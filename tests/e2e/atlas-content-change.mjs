import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { unzipSync } from 'fflate';
import { saveBoardPng } from './screenshot.mjs';

const { TESSERA_EVIDENCE_DIR: output, TESSERA_CDP_URL: cdp, TESSERA_INSTALLED_PROJECT: installed } = process.env;
assert(output && cdp && installed, 'Set the ATLAS evidence path, local CDP endpoint, and installed original project.');
assert(['localhost', '127.0.0.1'].includes(new URL(cdp).hostname));
const archivePath = join(output, 'atlas-react-project.zip');
const archive = await readFile(archivePath);
const sha256 = data => createHash('sha256').update(data).digest('hex');
const files = unzipSync(archive);
const capture = JSON.parse(await readFile(join(output, 'captured-layout.ir.json'), 'utf8'));
const cards = capture.nodes.filter(node => node.name.value === 'Task Card').map(node => node.id);
assert.equal(cards.length, 3);
const copy = await mkdtemp('/tmp/opencode/atlas-content-');
let browser;
let server;
const preview = new URL(process.env.TESSERA_LAYOUT_PREVIEW ?? 'http://127.0.0.1:19029').origin;
assert(['localhost', '127.0.0.1'].includes(new URL(preview).hostname));
const mutation = 'http://127.0.0.1:19036';
const changedFile = 'src/components/layers.tsx';
try {
  execFileSync('unzip', ['-q', archivePath, '-d', copy]);
  await symlink(resolve(installed, 'node_modules'), join(copy, 'node_modules'), 'dir');
  const file = join(copy, changedFile);
  const baselineText = 'Share the revised milestone list with the team.';
  const additionalText = ' Coordinate with design, engineering, security, project management, release planning and customer operations before confirming final assignments. Capture dependencies across workstreams, update the follow-up checklist, report open risks, document approvers and send a revised plan for every milestone still in progress.';
  const source = await readFile(file, 'utf8');
  assert.equal(source.split(baselineText).length, 2);
  await writeFile(file, source.replace(baselineText, baselineText + additionalText));
  server = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '19036', '--strictPort'], { cwd: copy, detached: true, stdio: 'ignore' });
  server.unref();
  let ready = false;
  for (let i = 0; i < 80; i++) {
    if (server.exitCode !== null) throw Error(`Disposable Vite exited: ${server.exitCode}`);
    try { if ((await fetch(mutation)).ok) { ready = true; break; } } catch { /* Starting. */ }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert(ready, 'Disposable Vite server did not start.');
  browser = await chromium.connectOverCDP(cdp);
  const pages = browser.contexts()[0].pages();
  assert.equal(pages.length, 1);
  const page = pages[0];
  await page.goto('about:blank');
  let allowed = preview;
  const denied = [];
  await page.route('**/*', route => {
    const origin = new URL(route.request().url()).origin;
    if (origin === allowed) return route.continue();
    denied.push(origin); return route.abort();
  });
  await page.routeWebSocket(/.*/, ws => {
    if (new URL(ws.url()).host === new URL(allowed).host) return ws.connectToServer();
    denied.push(new URL(ws.url()).origin); return ws.close();
  });
  async function read(origin) {
    await page.goto('about:blank');
    allowed = origin;
    await page.setViewportSize({ width: 1160, height: 900 });
    await page.goto(origin);
    await page.getByText('Project operations', { exact: true }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page.evaluate(ids => ids.map(id => {
      const el = [...document.querySelectorAll('[data-source-id]')].find(item => item.dataset.sourceId === id);
      const { x, y, width, height } = el.getBoundingClientRect();
      return { id, x, y, width, height, text: [...el.querySelectorAll('p')].map(p => p.textContent).join(' ') };
    }).sort((a, b) => a.y - b.y), cards);
  }
  const before = await read(preview);
  const after = await read(mutation);
  assert.equal(before[0].id, after[0].id);
  assert(after[0].text.includes(additionalText));
  const increase = after[0].height - before[0].height;
  assert(increase >= 18, 'Longer text must increase the height of the reusable task card.');
  assert(after.slice(1).every((card, i) => card.id === before[i + 1].id && Math.abs(card.y - before[i + 1].y - increase) < .05),
    'Following cards must move by the increased intrinsic height.');
  assert.deepEqual(denied, []);
  for (const [path, data] of Object.entries(files)) {
    if (!path.endsWith('/') && path !== changedFile) assert.equal(sha256(await readFile(join(copy, path))), sha256(data));
  }
  assert.equal(sha256(await readFile(archivePath)), sha256(archive));
  await saveBoardPng(page, join(output, 'content-modified.png'));
  await writeFile(join(output, 'content-mutation.json'), `${JSON.stringify({ changedFile, increase, before, after, zipSha256: sha256(archive) }, null, 2)}\n`);
  await read(preview);
  await page.getByLabel('Preview theme').selectOption({ label: 'Appearance: Dark' });
  console.log(`A longer description added ${increase} CSS px to a shared card and moved both later cards by the same amount; original ZIP and preview unchanged.`);
} finally {
  if (server?.pid && server.exitCode === null) {
    try { process.kill(-server.pid, 'SIGTERM'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
  }
  if (browser) await browser.close();
  await rm(copy, { recursive: true, force: true });
}
