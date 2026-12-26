import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { cases } from './aether-cases.mjs';
import { frameMotion, installObserver, liveMotion, raster } from './kinetic-motion-samples.mjs';

const { TESSERA_CDP_URL: cdp, TESSERA_WORKSPACE_URL: workspace, TESSERA_NATIVE_REFERENCE_DIR: out } = process.env;
assert(cdp && workspace && out);
assert(['127.0.0.1', 'localhost'].includes(new URL(cdp).hostname));
const source = new URL(workspace);
assert.equal(source.origin, 'http://localhost:19001');
const viewer = new URL(source.origin);
viewer.search = new URLSearchParams({ screen: 'viewer', section: 'interactions', 'file-id': source.searchParams.get('file-id'), 'page-id': source.searchParams.get('page-id') });
const { boards } = JSON.parse(await readFile(join(out, 'light.json'), 'utf8'));
const receipt = join(out, 'native-cases.json');
const results = process.env.TESSERA_RESUME_NATIVE === '1' ? await readFile(receipt, 'utf8').then(JSON.parse).catch(error => {
  if (error.code === 'ENOENT') return [];
  throw error;
}) : [];
const browser = await chromium.connectOverCDP(cdp);
try {
  const [context] = browser.contexts();
  assert.equal(context.pages().length, 1);
  const [page] = context.pages();
  await page.addInitScript(installObserver);
  const panel = key => page.locator(`[id="overlay-${boards[key].id}"]`);
  const readyHotspot = locator => locator.locator('svg rect[pointer-events="all"]').first().waitFor();
  async function visit(key) {
    const board = boards[key];
    viewer.searchParams.set('frame-id', board.id);
    await page.setViewportSize({ width: 1440, height: 1270 });
    await page.goto('about:blank');
    await page.goto(viewer.href, { waitUntil: 'domcontentloaded' });
    const canvas = page.locator(`[id="screenshot-${board.id}"]`).first();
    await canvas.waitFor({ timeout: 50_000 });
    await page.getByRole('button', { name: 'Interactions', exact: true }).dispatchEvent('click');
    await page.getByText("Don't show interactions", { exact: true }).dispatchEvent('click');
    await readyHotspot(page.locator('#viewer-section'));
    await page.getByRole('button', { name: '100%', exact: true }).waitFor();
    let box = await canvas.boundingBox();
    if (Math.abs(box.y - Math.round(box.y)) > .01) {
      await page.setViewportSize({ width: 1440, height: 1271 });
      box = await canvas.boundingBox();
    }
    assert(Math.abs(box.width - board.bounds.width) < 1);
    return box;
  }
  function sourceLayer(key, to, close) {
    const layer = boards[key].layers.find(item => item.actions.some(action => action.trigger === 'click' && (close
      ? action.kind === 'close-overlay' : action.destination === boards[to].id)));
    assert(layer, `${key} → ${to}`);
    return layer;
  }
  async function click(key, layer, box) {
    const board = boards[key];
    const { x, y, width, height } = layer.bounds;
    await page.mouse.click(box.x + x - board.bounds.x + width / 2, box.y + y - board.bounds.y + height / 2);
  }
  async function prepare(scenario) {
    const bounds = await visit(scenario.from);
    if (!scenario.setup) return { bounds, active: scenario.from, point: bounds };
    await click(scenario.from, sourceLayer(scenario.from, scenario.setup), bounds);
    const overlay = panel(scenario.setup);
    await overlay.waitFor(); await readyHotspot(overlay);
    await page.waitForFunction(() => document.getAnimations().every(animation => !animation.effect?.target?.closest('#viewer-section') || animation.playState !== 'running'));
    return { bounds, active: scenario.setup, point: await overlay.boundingBox() };
  }

  const viewerOutput = process.env.TESSERA_NATIVE_DARK_WORK_DIR;
  if (viewerOutput) {
    const theme = process.env.TESSERA_NATIVE_VIEWER_THEME ?? 'dark';
    assert(['light', 'dark'].includes(theme));
    const keys = process.env.TESSERA_NATIVE_VIEWER_KEYS?.split(',') ?? ['work-mobile', 'work-tablet', 'work-desktop'];
    assert(keys.every(key => boards[key] && key.includes('-')));
    await mkdir(viewerOutput, { recursive: true });
    const references = [];
    for (const key of keys) {
      const box = await visit(key);
      const file = `viewer-${key}-${theme}.png`;
      const bytes = await raster(page, box, join(viewerOutput, file));
      references.push({ key, file, sha256: createHash('sha256').update(bytes).digest('hex') });
    }
    const receipt = process.env.TESSERA_NATIVE_VIEWER_KEYS ? `viewer-${theme}.json` : 'viewer-dark-work.json';
    await writeFile(join(viewerOutput, receipt), `${JSON.stringify(references, null, 2)}\n`);
  }
  for (const scenario of viewerOutput ? [] : cases) {
    if (results.some(item => item.key === scenario.key)) continue;
    const { key, to, close, tracks } = scenario;
    let scene = await prepare(scenario);
    const layer = sourceLayer(scene.active, to, close);
    const activate = () => click(scene.active, layer, scene.point);
    let observed = [];
    let timingIssue;
    if (tracks) {
      try { observed = await liveMotion(page, activate, tracks, true); }
      catch (error) {
        if (error.name !== 'TimeoutError') throw error;
        observed = await page.evaluate(() => window.kineticMotion.report());
        timingIssue = error.message;
        await writeFile(join(out, `native-${key}-timing-timeout.json`), `${JSON.stringify({ timingIssue, observed }, null, 2)}\n`);
        scene = await prepare(scenario);
        await activate();
      }
    } else await activate();
    if (close) await panel(to).waitFor({ state: 'detached' });
    else if (to.includes('-')) await page.locator(`[id="screenshot-${boards[to].id}"]`).first().waitFor();
    else await panel(to).waitFor();
    await page.waitForFunction(() => document.getAnimations().every(animation => !animation.effect?.target?.closest('#viewer-section') || animation.playState !== 'running'), null, { timeout: 30_000 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const file = `native-${key}-settled.png`;
    const bytes = await raster(page, scene.bounds, join(out, file));
    const positions = await page.locator('#viewer-section [id^="overlay-"]').evaluateAll((nodes, base) => nodes.map(node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { id: node.id.slice(8), x: x - base.x, y: y - base.y, width, height };
    }), scene.bounds);
    let frames;
    if (scenario.frames) {
      const again = await prepare(scenario);
      try {
        frames = await frameMotion(page, () => click(again.active, sourceLayer(again.active, to, close), again.point), tracks, again.bounds, out, `native-${key}`, true);
      } catch (error) {
        await writeFile(join(out, `native-${key}-frame-error.json`), `${JSON.stringify({ error: error.message, observed: await page.evaluate(() => window.kineticMotion.report()) }, null, 2)}\n`);
        throw error;
      }
    }
    results.push({ key, source: layer.id, settledFile: file, sha256: createHash('sha256').update(bytes).digest('hex'),
      positions, timing: tracks && !timingIssue ? observed.slice(-tracks) : [], observed, timingIssue, frames });
    await writeFile(`${receipt}.next`, `${JSON.stringify(results, null, 2)}\n`);
    await rename(`${receipt}.next`, receipt);
    console.log(`${key}: native settled state${frames ? ' and five native frame samples' : ''} saved.`);
  }
} finally { await browser.close(); }
