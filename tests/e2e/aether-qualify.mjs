import assert from 'node:assert/strict';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { unzipSync, strFromU8 } from 'fflate';
import { cases, overlays, pathFor, roles, routes, widths } from './aether-cases.mjs';
import { aetherJourneys } from './aether-journeys.mjs';
import { digest, visualCase } from './aether-visual.mjs';
import { frameMotion, installObserver, liveMotion } from './kinetic-motion-samples.mjs';

const { TESSERA_CDP_URL: cdp, TESSERA_NATIVE_REFERENCE_DIR: native, TESSERA_EVIDENCE_DIR: output } = process.env;
assert(cdp && native && output && ['127.0.0.1', 'localhost'].includes(new URL(cdp).hostname));
const read = (dir, file) => readFile(join(dir, file), 'utf8').then(JSON.parse);
async function save(file, value) {
  const target = join(output, file);
  await writeFile(`${target}.next`, `${JSON.stringify(value, null, 2)}\n`);
  await rename(`${target}.next`, target);
}
const archive = await readFile(join(output, 'aether-react-project.zip'));
const sha256 = digest(archive);
assert.equal(sha256, (await read(output, 'capture.json')).sha256);
const files = unzipSync(archive);
const text = file => JSON.parse(strFromU8(files[file]));
const ir = await read(output, 'integrated.ir.json');
const manifest = text('export-manifest.json');
assert.deepEqual(manifest.navigation, ir.interactions);
assert.deepEqual(manifest.overlayActions, ir.overlayActions);
const themes = Object.fromEntries(text('src/design-system/tokens.json').contexts.map(item => [item.label.split(': ').at(-1).toLowerCase(), item.key]));
assert(themes.light && themes.dark);
const references = { light: (await read(native, 'light.json')).boards, dark: (await read(native, 'dark.json')).boards };
const nativeCases = await read(native, 'native-cases.json');
const nodeIds = new Map(ir.nodes.map(node => [node.sourceId, node.id]));
const nodes = new Map(ir.nodes.map(node => [node.id, node]));
const masks = new Map(ir.nodes.filter(node => node.paint.mask?.value === true).map(node => {
  const source = nodes.get(node.children[0]);
  return [source.id, { group: node.id, radii: source.paint.cornerRadii.value }];
}));
const basePort = Number(process.env.TESSERA_AETHER_PORT_BASE ?? 19067);
const production = `http://127.0.0.1:${basePort + 1}`;
const development = `http://127.0.0.1:${basePort}`;
const recheck = process.env.TESSERA_RECHECK === '1';
const keyboardRecheck = recheck && process.env.TESSERA_RECHECK_KEYBOARD === '1';
const darkWork = process.env.TESSERA_NATIVE_DARK_WORK_DIR;
const viewerReferences = darkWork ? await read(darkWork, 'viewer-dark-work.json') : [];
let origin = development;
const browser = await chromium.connectOverCDP(cdp);
const [context] = browser.contexts();
assert.equal(context.pages().length, 1);
const [page] = context.pages();
const unauthorized = [], errors = [];
const visual = [], animation = [], failures = [];
const action = (name, role = 'button') => page.getByRole(role, { name, exact: true });
const dialog = key => page.getByRole('dialog', { name: overlays.find(item => item.key === key).name, exact: true });
const ready = () => page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(image => image.decode())); });
const settled = () => page.waitForFunction(() => !document.getAnimations().length && !document.querySelector('[data-motion-surface="outgoing"]'));
const verifyPath = async path => {
  await page.locator(`[data-logical-page="${path}"]`).waitFor();
  assert.equal(new URL(page.url()).pathname, path);
};
async function visit(key, theme = 'light') {
  const role = key.split('-')[1], path = pathFor(key);
  await page.setViewportSize({ width: widths[role], height: keyboardRecheck ? 1040 : 1350 });
  await page.goto(origin + path);
  await page.locator(`[data-logical-page="${path}"][data-viewport-layout="${role}"]`).waitFor();
  await page.getByLabel('Preview theme').selectOption(themes[theme]);
  await ready();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}
const press = async (name, role) => { await action(name, role).focus(); await page.keyboard.press('Enter'); };
const sourceIds = (board, label) => nodeIds.get(references.light[board].layers.find(layer => layer.name === label).id);
async function activate(item) {
  const control = page.locator(`[data-source-id="${nodeIds.get(item.source)}"]`);
  if (keyboardRecheck) {
    await control.focus();
    await page.keyboard.press('Enter');
  } else await control.click();
}
async function prepare(scenario) {
  await visit(scenario.from);
  if (scenario.setup) {
    await action('View project image').click(); await dialog(scenario.setup).waitFor(); await settled();
  }
  return page.locator('main').boundingBox();
}
const timing = tracks => tracks.map(({ start, done, endTime, raf, canceled }) => {
  const elapsed = Number.isFinite(start) && Number.isFinite(done) ? done - start : null;
  const maxRafGapMs = raf.length < 2 ? null : Math.max(...raf.slice(1).map((item, index) => item.now - raf[index].now));
  const differenceMs = elapsed === null ? null : Math.abs(elapsed - endTime);
  return { expected: endTime, elapsed, differenceMs, maxRafGapMs, canceled: Boolean(canceled),
    passed: !canceled && differenceMs !== null && differenceMs <= 50 && maxRafGapMs !== null && maxRafGapMs <= 50 };
});
async function compare(parameters) {
  const result = await visualCase({ page, native, output, nodeIds, masks, ...parameters });
  const previous = visual.findIndex(item => item.name === parameters.name);
  if (previous < 0) visual.push(result); else visual[previous] = result;
  await save('visual-comparison.json', { sha256, threshold: .1, includeAA: true, comparisons: visual });
  console.log(`${result.name}: ${(result.fraction * 100).toFixed(3)}% pixels, ${result.maxGeometry.toFixed(3)} CSS px (${result.passed ? 'pass' : 'fail'}).`);
}
async function measure(name, run) {
  try { await run(); }
  catch (error) {
    failures.push({ name, error: error.stack });
    await save('qualification-failures.json', failures);
    console.error(name, error.message);
  }
}

try {
  if (recheck || process.env.TESSERA_RESUME_VISUAL === '1') {
    const previous = await read(output, 'visual-comparison.json');
    assert.equal(previous.sha256, sha256);
    visual.push(...previous.comparisons);
  }
  await page.goto('about:blank');
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    unauthorized.push(url.origin); return route.abort();
  });
  await page.routeWebSocket(/.*/, socket => {
    const url = new URL(socket.url());
    if (url.host === new URL(origin).host) return socket.connectToServer();
    unauthorized.push(url.origin); return socket.close();
  });
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  await page.addInitScript(installObserver);
  if (!recheck) await measure('development', async () => {
    await visit('home-desktop'); await press('Explore work', 'link'); await verifyPath('/work'); await settled();
    await save('development.json', { sha256, origin, authoredNavigationPassed: true });
  });
  origin = production;
  for (const route of routes) for (const role of roles) for (const theme of ['light', 'dark']) {
    const key = `${route.key}-${role}`, name = `${key}-${theme}`;
    if (visual.some(item => item.name === name && item.passed)) continue;
    await measure(name, async () => {
      await visit(key, theme);
      const board = references[theme][key];
      const viewer = theme === 'dark' && viewerReferences.find(item => item.key === key);
      await compare(viewer ? { name, native: darkWork, ...viewer, board } : { name, file: `penpot-${name}.png`, sha256: board.sha256, board });
    });
  }
  if (recheck) animation.push(...await read(output, 'animation-comparison.json'));
  for (const scenario of cases) await measure(scenario.key, async () => {
    const item = nativeCases.find(entry => entry.key === scenario.key);
    assert(item, 'Native settled capture missing');
    const previous = animation.find(result => result.key === scenario.key);
    if (previous?.generatedTiming.every(track => track.passed)) return;
    if (recheck && scenario.to.includes('-')) await visit(scenario.to);
    await prepare(scenario);
    const attempts = [];
    if (scenario.tracks) {
      const play = () => liveMotion(page, () => activate(item), scenario.tracks);
      attempts.push(await play());
      for (let retry = 0; retry < (recheck ? 4 : 2) && !timing(attempts.at(-1)).every(track => track.passed); retry++) {
        await prepare(scenario); attempts.push(await play());
      }
    } else await activate(item);
    await settled(); await ready();
    if (previous) {
      previous.generatedTiming = timing(attempts.at(-1) ?? []);
      previous.generatedAttempts.push(...attempts);
      previous.targetPreloadedOnRecheck = recheck && scenario.to.includes('-');
      if (keyboardRecheck) previous.keyboardRecheckViewport = page.viewportSize();
      await save('animation-comparison.json', animation);
      return;
    }
    const board = references.light[scenario.to.includes('-') ? scenario.to : scenario.from];
    if (!visual.some(entry => entry.name === `${scenario.key}-settled` && entry.passed)) {
      await compare({ name: `${scenario.key}-settled`, file: item.settledFile, sha256: item.sha256, board, panels: item.positions });
    }
    const result = { key: scenario.key, nativeTiming: timing(item.timing), nativeTimingIssue: item.timingIssue,
      generatedTiming: timing(attempts.at(-1) ?? []), generatedAttempts: attempts };
    animation.push(result);
    await save('animation-comparison.json', animation);
    if (!scenario.frames) return;
    assert(item.frames, 'Native normalized frames missing');
    const bounds = await prepare(scenario);
    const generated = await frameMotion(page, () => activate(item), scenario.tracks, bounds, output, `react-${scenario.key}`);
    const metadata = ({ duration, delay, easing }) => ({ duration, delay, easing });
    result.nativeOptions = item.frames.timing.map(metadata);
    result.generatedOptions = generated.timing.map(metadata);
    result.metadataMatches = JSON.stringify(result.nativeOptions) === JSON.stringify(result.generatedOptions);
    result.samples = generated.samples.map((frame, index) => ({ fraction: frame.fraction, reactFile: frame.file, nativeFile: item.frames.samples[index].file,
      players: frame.players.map((player, track) => {
        const source = item.frames.samples[index].players[track], initial = item.frames.samples[0].players[track], start = generated.samples[0].players[track];
        const comparable = source.visible && initial.visible && player.visible && start.visible;
        const travel = Math.max(...item.frames.samples.map(sample => Math.hypot(sample.players[track].x - initial.x, sample.players[track].y - initial.y)));
        const positionDelta = comparable ? Math.hypot(source.x - initial.x - player.x + start.x, source.y - initial.y - player.y + start.y) : null;
        const positionTolerance = Math.max(3, travel * .01);
        const opacityDelta = comparable ? Math.abs(source.opacity - player.opacity) : null;
        return { comparable, source, player, positionDelta, positionTolerance, opacityDelta,
          passed: comparable ? positionDelta <= positionTolerance && opacityDelta <= .03 : null };
      }) }));
    await save('animation-comparison.json', animation);
  });
  if (!recheck) await measure('journeys', async () => {
    const result = await aetherJourneys({ page, visit, press, action, dialog, verifyPath, settled, ready, themes, origin, sourceIds,
      save: journeys => save('journeys.json', { journeys }) });
    await save('journeys.json', result);
    assert(result.journeys.every(journey => journey.passed), 'One or more journeys failed');
  });
  await visit('home-desktop');
  await save('browser.json', { sha256, preview: page.url(), browser: browser.version(), tabs: context.pages().length, unauthorized, errors });
  await save('qualification-failures.json', failures);
  assert.deepEqual(unauthorized, []);
  assert.deepEqual(errors, []);
  assert.deepEqual(failures, []);
  assert.equal(visual.length, 30 + cases.length);
  const visualFailed = visual.filter(item => !item.passed).map(item => item.name);
  const motionFailed = animation.filter(item => !item.generatedTiming.every(track => track.passed) || item.metadataMatches === false ||
    item.samples?.some(sample => sample.players.some(track => track.passed === false))).map(item => item.key);
  await save('gates.json', { visualFailed, motionFailed, passes: !visualFailed.length && !motionFailed.length });
  assert.deepEqual({ visualFailed, motionFailed }, { visualFailed: [], motionFailed: [] });
} finally { await browser.close(); }
