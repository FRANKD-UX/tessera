import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { cases } from './kinetic-cases.mjs';
import { frameMotion, installObserver, liveMotion, raster } from './kinetic-motion-samples.mjs';

const { TESSERA_CDP_URL: cdp, TESSERA_WORKSPACE_URL: workspace, TESSERA_NATIVE_REFERENCE_DIR: out, TESSERA_PROBE_OUTPUT: probeFile } = process.env;
assert(cdp && workspace && out);
assert(['127.0.0.1', 'localhost'].includes(new URL(cdp).hostname));
const source = new URL(workspace);
assert.equal(source.origin, 'http://localhost:19001');
const viewer = new URL(source.origin);
viewer.search = new URLSearchParams({ screen: 'viewer', section: 'interactions', 'file-id': source.searchParams.get('file-id'), 'page-id': source.searchParams.get('page-id') });
const { boards } = JSON.parse(await readFile(join(out, 'light.json'), 'utf8'));
const reportFile = join(out, 'native-motion.json');
const results = process.env.TESSERA_RESUME_NATIVE === '1' ? await readFile(reportFile, 'utf8').then(JSON.parse).catch(error => {
  if (error.code === 'ENOENT') return [];
  throw error;
}) : [];
const browser = await chromium.connectOverCDP(cdp);
try {
  const [context] = browser.contexts();
  assert.equal(context.pages().length, 1);
  const [page] = context.pages();
  await page.addInitScript(installObserver);
  async function visit(id, hints = true) {
    viewer.searchParams.set('frame-id', id);
    await page.setViewportSize({ width: 1440, height: 1250 });
    await page.goto('about:blank');
    await page.goto(viewer.href, { waitUntil: 'domcontentloaded' });
    const surface = page.locator(`[id="screenshot-${id}"]`).first();
    await surface.waitFor({ timeout: 45_000 });
    if (hints) {
      await page.getByRole('button', { name: 'Interactions', exact: true }).dispatchEvent('click');
      await page.getByText("Don't show interactions", { exact: true }).dispatchEvent('click');
      await page.locator('#viewer-section svg rect[pointer-events="all"]').first().waitFor();
    }
    let box = await surface.boundingBox();
    if (Math.abs(box.y - Math.round(box.y)) > .01) {
      await page.setViewportSize({ width: 1440, height: 1251 });
      box = await surface.boundingBox();
    }
    await page.getByRole('button', { name: '100%', exact: true }).waitFor();
    return box;
  }
  const overlay = id => page.locator(`[id="overlay-${id}"]`);
  async function clickLayer(board, source, box) {
    const l = board.layers.find(layer => layer.name === source);
    assert(l, source);
    const { x, y, width, height } = l.bounds;
    await page.mouse.click(box.x + x - board.bounds.x + width / 2, box.y + y - board.bounds.y + height / 2);
    return l.actions.find(action => action.trigger === 'click');
  }
  async function prepare(scenario) {
    const board = boards[scenario.board];
    const base = await visit(board.id);
    assert(Math.abs(base.width - board.bounds.width) < 1);
    if (!scenario.setup) return { base, input: board, box: base };
    await clickLayer(board, scenario.setup === 'preview' ? 'View angle' : 'Powertrain control', base);
    const opened = overlay(boards[scenario.setup].id);
    await opened.waitFor();
    await page.waitForFunction(() => document.getAnimations().every(animation => !animation.effect?.target?.closest('#viewer-section') || animation.playState !== 'running'));
    return { base, input: boards[scenario.setup], box: await opened.boundingBox() };
  }

  for (const scenario of cases) {
    if (results.some(item => item.key === scenario.key)) continue;
    const live = await prepare(scenario);
    const timing = await liveMotion(page, () => clickLayer(live.input, scenario.source, live.box), scenario.tracks, true);
    const scope = boards[scenario.target];
    if (scenario.close) await overlay(scope.id).waitFor({ state: 'detached' });
    else if (scenario.target.includes('-')) await page.locator(`[id="screenshot-${scope.id}"]`).first().waitFor();
    else await overlay(scope.id).waitFor();
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    const settledFile = `native-${scenario.key}-settled.png`;
    const settledPng = await raster(page, live.base, join(out, settledFile));
    const positions = await page.locator('#viewer-section [id^="overlay-"]').evaluateAll((elements, base) => elements.map(el => {
      const { x, y, width, height } = el.getBoundingClientRect(); return { id: el.id.slice('overlay-'.length), x: x - base.x, y: y - base.y, width, height };
    }), live.base);
    const seq = await prepare(scenario);
    const frames = await frameMotion(page, () => clickLayer(seq.input, scenario.source, seq.box), scenario.tracks, seq.base, out, `native-${scenario.key}`, true);
    results.push({ key: scenario.key, timing: timing.slice(-scenario.tracks), observedTracks: timing, frames, positions, settledFile,
      sha256: createHash('sha256').update(settledPng).digest('hex') });
    await writeFile(reportFile, `${JSON.stringify(results, null, 2)}\n`);
    console.log(`${scenario.key}: native timing and five frame samples saved.`);
  }

  if (process.env.TESSERA_RETRY_NATIVE_TIMING === '1') {
    const reliable = tracks => tracks.every(track => {
      const gaps = track.raf.slice(1).map((item, index) => item.now - track.raf[index].now);
      return !track.canceled && typeof track.start === 'number' && gaps.length && Math.max(...gaps) <= 50 &&
        Math.abs(track.done - track.start - track.endTime) <= 50;
    });
    for (const scenario of cases) {
      const result = results.find(item => item.key === scenario.key);
      if (reliable(result.timing)) continue;
      const input = await prepare(scenario);
      const observed = await liveMotion(page, () => clickLayer(input.input, scenario.source, input.box), scenario.tracks, true);
      const timing = observed.slice(-scenario.tracks);
      result.timingAttempts ??= [result.observedTracks];
      result.timingAttempts.push(observed);
      if (reliable(timing)) { result.timing = timing; result.observedTracks = observed; }
      await writeFile(reportFile, `${JSON.stringify(results, null, 2)}\n`);
      console.log(`${scenario.key}: native unpaused retry ${reliable(timing) ? 'passed the fixed timing gates' : 'remains inconclusive'}.`);
    }
  }

  if (process.env.TESSERA_NATIVE_INTERRUPT === '1') {
    const scenario = cases.find(item => item.key === 'preview-dissolve');
    const scene = await prepare(scenario);
    await page.evaluate(() => window.kineticMotion.arm('frames'));
    await clickLayer(scene.input, scenario.source, scene.box);
    const panelBoard = boards.preview;
    const panel = overlay(panelBoard.id);
    await panel.waitFor();
    await panel.locator('svg rect[pointer-events="all"]').first().waitFor();
    const [opening] = await page.evaluate(() => window.kineticMotion.report());
    assert(opening && opening.duration === 560);
    const midflight = await page.evaluate(duration => window.kineticMotion.seek(.25, duration), opening.duration);
    assert.equal(midflight[0].sampledClock, opening.duration / 4);
    const panelBounds = await panel.boundingBox();
    const closing = await liveMotion(page, () => clickLayer(panelBoard, 'Panel close', panelBounds), 1, true);
    await panel.waitFor({ state: 'detached' });
    await writeFile(join(out, 'native-interruption.json'), `${JSON.stringify({ method: 'Pause the actual native opening, seek to 25%, then click the authored close control',
      opening, midflight, closing, nativePanelClosed: true,
      remainingViewerPlayers: await page.evaluate(() => document.getAnimations().filter(item => item.effect?.target?.closest('#viewer-section')).length),
    }, null, 2)}\n`);
    console.log('Native overlay interruption at the observed opening clock reached its authored close state.');
  }

  if (probeFile) {
    const probe = JSON.parse(await readFile(probeFile, 'utf8'));
    await page.addInitScript((id) => {
      window.kineticMotion.arm('live');
      const observer = new MutationObserver(() => {
        if (document.getElementById('screenshot-' + id)) { window.kineticDelayedVisible = performance.now(); observer.disconnect(); }
      });
      observer.observe(document, { childList: true, subtree: true });
    }, probe.boards.delayed);
    viewer.searchParams.set('frame-id', probe.boards.delayed);
    await page.goto(viewer.href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.kineticMotion.settled(), null, { timeout: 25_000 });
    await page.locator(`[id="screenshot-${probe.boards.target}"]`).first().waitFor();
    const observation = await page.evaluate(() => ({ sourceMounted: window.kineticDelayedVisible, tracks: window.kineticMotion.report() }));
    await writeFile(join(out, 'native-delay.json'), `${JSON.stringify({ authoredDelay: probe.delay.board[0].delay, ...observation }, null, 2)}\n`);
  }
} finally { await browser.close(); }
