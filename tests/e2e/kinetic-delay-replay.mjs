import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { installObserver } from './kinetic-motion-samples.mjs';

const { TESSERA_CDP_URL: cdp, TESSERA_EVIDENCE_DIR: evidence, TESSERA_PROBE_OUTPUT: probeFile } = process.env;
assert(cdp && evidence && probeFile);
assert(['127.0.0.1', 'localhost'].includes(new URL(cdp).hostname));
const read = async path => JSON.parse(await readFile(path, 'utf8'));
const { delay: { board: [observation] } } = await read(probeFile);
assert(observation.trigger === 'after-delay' && observation.kind === 'navigate-to');
const captured = await read(join(evidence, 'motion.ir.json'));
const boards = new Map(captured.boards.map(board => [board.id, board]));
const view = (path, role) => captured.routes.pages.find(page => page.path === path).viewports.find(item => item.role === role).boardId;
// Add the separately observed Penpot timer to a supplemental source IR; the original KINETIC ZIP stays untouched.
const timer = { kind: 'navigate', sourceId: boards.get(view('/', 'mobile')).root, destination: view('/concept', 'mobile'),
  delay: observation.delay, animation: observation.animation };
const stage = await mkdtemp(join('/tmp/opencode', 'kinetic-delay-'));
const ir = join(stage, 'supplemental.ir.json'), archive = join(stage, 'supplemental.zip');
await writeFile(ir, JSON.stringify({ ...captured, interactions: [...captured.interactions, timer] }));
const recompiled = JSON.parse(execFileSync(process.execPath, ['tests/e2e/recompile-capture.mjs', ir,
  join(evidence, 'kinetic-react-project.zip'), archive], { encoding: 'utf8' }));
execFileSync('unzip', ['-q', archive, '-d', stage]);
for (const args of [['ci'], ['run', 'build']]) execFileSync('npm', args, { cwd: stage });
const origin = 'http://127.0.0.1:19064';
const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', '19064', '--strictPort'], { cwd: stage, detached: true, stdio: 'ignore' });
server.unref();
let browser;
try {
  let ready = false;
  for (let attempt = 0; attempt < 60 && !ready; attempt++) {
    if (server.exitCode !== null) throw Error('Supplemental preview exited.');
    try { ready = (await fetch(origin)).ok; } catch { /* Starting. */ }
    if (!ready) await new Promise(resolve => setTimeout(resolve, 200));
  }
  assert(ready);
  browser = await chromium.connectOverCDP(cdp);
  const [context] = browser.contexts();
  assert.equal(context.pages().length, 1);
  const [page] = context.pages();
  await page.addInitScript(installObserver);
  await page.addInitScript(() => {
    window.delayMeasures = {};
    const observer = new MutationObserver(() => {
      for (const [marker, route] of [['entry', '/'], ['destination', '/concept']]) {
        if (window.delayMeasures[marker] === undefined && document.querySelector('[data-logical-page="' + route + '"]')) {
          window.delayMeasures[marker] = performance.now();
        }
      }
    });
    observer.observe(document, { subtree: true, childList: true, attributes: true });
  });
  const board = path => page.locator(`[data-logical-page="${path}"]`);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.goto(origin + '/'); await board('/concept').waitFor();
  const clock = await page.evaluate(() => ({ ...window.delayMeasures, running: document.getAnimations().length }));
  assert.equal(clock.running, 0);
  const elapsed = clock.destination - clock.entry;
  assert(Math.abs(elapsed - timer.delay) <= 50, JSON.stringify(clock));
  assert.equal(new URL(page.url()).pathname, '/concept');

  await page.goto(origin + '/'); await board('/').waitFor();
  await page.setViewportSize({ width: 768, height: 1000 });
  await page.locator('[data-viewport-layout="tablet"]').waitFor();
  await page.waitForFunction(delay => performance.now() - window.delayMeasures.entry >= delay + 125, timer.delay);
  assert.equal(new URL(page.url()).pathname, '/');
  assert.equal(await board('/concept').count(), 0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await writeFile(join(evidence, 'delay-checks.json'), `${JSON.stringify({ method: 'supplemental compilation replay of public timer parameters',
    timer, elapsed, clock, canceledOnBreakpointUnmount: true, reducedMotionPreservedTimer: true,
    supplementalZipSha256: createHash('sha256').update(await readFile(archive)).digest('hex'), originalZipSha256: recompiled.originalSha256 }, null, 2)}\n`);
  console.log(`Supplemental delayed route: ${elapsed.toFixed(1)} ms; reduced motion and responsive timer cleanup passed.`);

  // The original, unmodified package also stays open on its own port during the supplemental replay.
  const original = 'http://127.0.0.1:19063';
  await page.goto(original + '/');
  const press = async (role, name) => { await page.getByRole(role, { name, exact: true }).focus(); await page.keyboard.press('Enter'); };
  const active = () => page.waitForFunction(() => document.getAnimations().length > 0);
  const clean = () => page.waitForFunction(() => !document.getAnimations().length && !window.kineticMotion.preferenceListeners());
  await press('link', 'K1 concept'); await active();
  const theme = page.getByLabel('Preview theme');
  const dark = await theme.locator('option').filter({ hasText: /Dark$/ }).first().getAttribute('value');
  assert(dark);
  await theme.selectOption(dark); await clean();
  assert.equal(new URL(page.url()).pathname, '/concept');
  assert.equal(await theme.inputValue(), dark);
  await press('button', 'View vehicle angle'); await active();
  await page.emulateMedia({ reducedMotion: 'reduce' }); await clean();
  const modal = page.getByRole('dialog', { name: 'Vehicle preview', exact: true });
  assert(await modal.isVisible());
  await page.keyboard.press('Escape'); await modal.waitFor({ state: 'detached' });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await press('button', 'View vehicle angle'); await active();
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.locator('[data-viewport-layout="mobile"]').waitFor(); await clean();
  assert.equal(await page.locator('[data-overlay-board], [data-overlay-backdrop]').count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.style.overflow), '');
  assert.equal(await theme.inputValue(), dark);
  await writeFile(join(evidence, 'motion-lifecycle-supplement.json'), `${JSON.stringify({ previewOrigin: original,
    switchedThemeDuringPush: true, reducedMotionDuringPlaybackSettledOpen: true, breakpointDuringPlaybackReleasedOverlay: true,
    noLingeringPlayersOrPreferenceListeners: true, originalZipSha256: recompiled.originalSha256 }, null, 2)}\n`);
  console.log('Original package: theme, reduced-motion and breakpoint changes during playback passed.');
} finally {
  if (browser) await browser.close();
  if (server.pid && server.exitCode === null) try { process.kill(-server.pid, 'SIGTERM'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
}
