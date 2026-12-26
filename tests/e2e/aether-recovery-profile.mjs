import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { installObserver, liveMotion } from './kinetic-motion-samples.mjs';

const { TESSERA_CDP_URL: cdp, TESSERA_RECOVERY_DIR: output } = process.env;
const timingOnly = process.env.TESSERA_RECOVERY_TIMING_ONLY === '1';
assert(cdp && output && ['127.0.0.1', 'localhost'].includes(new URL(cdp).hostname));
const origins = { baseline: 'http://127.0.0.1:19068', candidate: 'http://127.0.0.1:19071' };
const cases = [
  { id: 'home-dissolve', from: '/', to: '/work', control: 'Explore work', tracks: 2 },
  { id: 'case-services', from: '/work/fieldwork', to: '/services', control: 'Studio services', tracks: 1 },
];
await mkdir(output, { recursive: true });
const report = [];
const system = async () => Object.fromEntries(await Promise.all(['pressure/cpu', 'pressure/memory', 'pressure/io', 'meminfo'].map(async name => {
  const text = await readFile(`/proc/${name}`, 'utf8');
  return [name, name === 'meminfo' ? text.split('\n').filter(line => /^(MemAvailable|SwapTotal|SwapFree):/.test(line)) : text.trim()];
})));
async function finishTrace() {
  const completed = new Promise(resolve => client.once('Tracing.tracingComplete', resolve));
  await client.send('Tracing.end');
  const { stream } = await completed;
  const chunks = [];
  try {
    for (;;) {
      const chunk = await client.send('IO.read', { handle: stream });
      chunks.push(Buffer.from(chunk.data, chunk.base64Encoded ? 'base64' : 'utf8'));
      if (chunk.eof) return Buffer.concat(chunks);
    }
  } finally { await client.send('IO.close', { handle: stream }); }
}
function summarize(trace) {
  const events = JSON.parse(trace).traceEvents;
  const input = events.find(event => event.name === 'aether-profile-click');
  assert(input, 'Missing trace window start');
  const started = input.ts;
  const finished = events.find(event => event.name === 'aether-profile-done').ts;
  const main = events.filter(event => event.pid === input.pid && event.tid === input.tid);
  const measured = main.filter(event => event.ph === 'X' && event.ts >= started && event.ts <= finished);
  const selected = ['RunTask', 'FunctionCall', 'EventDispatch', 'UpdateLayoutTree', 'Layout', 'PrePaint', 'Paint', 'Layerize', 'Commit'];
  const matches = (event, name) => event.name === name || (name === 'RunTask' && event.name === 'ThreadControllerImpl::RunTask');
  const counts = Object.fromEntries(selected.map(name => {
    const times = measured.filter(event => matches(event, name)).map(event => event.dur / 1000);
    return [name, { count: times.length, totalMs: times.reduce((a, b) => a + b, 0), maxMs: Math.max(0, ...times) }];
  }));
  const decode = events.filter(event => event.pid === input.pid && event.ph === 'X' && event.ts >= started && event.ts <= finished && /decode image|ImageDecode/i.test(event.name));
  const players = events.filter(event => event.pid === input.pid && event.name === 'Animation' && event.ts >= started && event.ts <= finished);
  const firstPlayer = players.find(event => event.ph === 'b');
  const finalPlayer = players.findLast(event => event.ph === 'e');
  const longTasks = measured.filter(event => matches(event, 'RunTask') && event.dur >= 50_000).map(task => ({ atMs: (task.ts - started) / 1000, ms: task.dur / 1000 }));
  const compositing = Object.fromEntries(['DrawFrame', 'DroppedFrame', 'RasterTask'].map(name => [name,
    events.filter(event => event.name === name && event.ts >= started && event.ts <= finished).length]));
  return { windowMs: (finished - started) / 1000, rendererMain: counts, longTasks, compositing,
    playerCreatedMs: firstPlayer ? (firstPlayer.ts - started) / 1000 : null,
    imageDecode: { count: decode.length, maxMs: Math.max(0, ...decode.map(event => event.dur / 1000)),
      beforePlayer: firstPlayer ? decode.filter(event => event.ts < firstPlayer.ts).length : null,
      duringPlayer: firstPlayer && finalPlayer ? decode.filter(event => event.ts >= firstPlayer.ts && event.ts <= finalPlayer.ts).length : null } };
}

if (process.env.TESSERA_RECOVERY_RESUMMARIZE === '1') {
  const summary = join(output, 'trace-summary.json');
  const runs = JSON.parse(await readFile(summary, 'utf8'));
  for (const run of runs) run.trace = summarize(gunzipSync(await readFile(join(output, run.name))));
  await writeFile(summary, `${JSON.stringify(runs, null, 2)}\n`);
  process.exit(0);
}

const browser = await chromium.connectOverCDP(cdp);
const [context] = browser.contexts();
assert.equal(context.pages().length, 1);
const [page] = context.pages();
const client = await context.newCDPSession(page);
try {
  await client.send('Performance.enable');
  await page.setViewportSize({ width: 1280, height: 1350 });
  for (const { id, from, to, control, tracks } of cases) for (const [build, origin] of Object.entries(origins)) for (const instrumented of timingOnly ? [true] : [false, true]) {
    await page.goto(origin + from);
    await page.locator(`[data-logical-page="${from}"]`).waitFor();
    await page.getByLabel('Preview theme').selectOption({ label: 'Light' });
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(image => image.decode())); });
    if (instrumented) await page.evaluate(installObserver);
    const environmentBefore = await system();
    const browserBefore = await client.send('Performance.getMetrics');
    if (!timingOnly) await client.send('Tracing.start', { transferMode: 'ReturnAsStream', categories: 'toplevel,devtools.timeline,blink.user_timing,cc,disabled-by-default-devtools.timeline.frame' });
    let timing;
    let trace;
    try {
      const target = page.getByRole('link', { name: control, exact: true });
      await target.evaluate(el => el.addEventListener('click', () => performance.mark('aether-profile-click'), { once: true, capture: true }));
      if (instrumented) timing = await liveMotion(page, () => target.click(), tracks);
      else {
        await target.click();
        // Trace through settlement without animation interception, repeated polling or screenshots.
        await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 1600)));
      }
      assert.equal(new URL(page.url()).pathname, to);
      await page.evaluate(() => performance.mark('aether-profile-done'));
    } finally { if (!timingOnly) trace = await finishTrace(); }
    const measured = timing?.map(({ raf, done, start, endTime }) => ({ elapsed: done - start, expected: endTime,
      frameGapMs: Math.max(0, ...raf.slice(1).map((tick, i) => tick.now - raf[i].now)) }));
    const name = `${id}-${build}-${timingOnly ? 'untraced' : instrumented ? 'observed' : 'plain'}.json.gz`;
    if (trace) await writeFile(join(output, name), gzipSync(trace));
    report.push({ id, build, instrumented, name: trace ? name : undefined, measured, trace: trace && summarize(trace),
      environmentBefore, environmentAfter: await system(), browserBefore, browserAfter: await client.send('Performance.getMetrics') });
    await writeFile(join(output, timingOnly ? 'untraced-timing.json' : 'trace-summary.json'), `${JSON.stringify(report, null, 2)}\n`);
    console.log(name, JSON.stringify(measured ?? []));
  }
} finally {
  await page.goto(origins.candidate);
  await client.detach();
  await browser.close();
}
