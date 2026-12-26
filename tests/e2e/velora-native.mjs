import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { openCases } from './velora-cases.mjs';

const { TESSERA_CDP_URL: cdp, TESSERA_VIEWER_URL: viewer, TESSERA_NATIVE_REFERENCE_DIR: output } = process.env;
assert(cdp && viewer && output && new URL(viewer).origin === 'http://localhost:19001');
assert(['localhost', '127.0.0.1'].includes(new URL(cdp).hostname));
const light = JSON.parse(await readFile(join(output, 'light.json'), 'utf8'));
const browser = await chromium.connectOverCDP(cdp, { timeout: 60_000 });
try {
  const [context] = browser.contexts();
  assert.equal(context.pages().length, 1);
  const [page] = context.pages();
  await page.setViewportSize({ width: 1440, height: 1740 });
  await page.bringToFront();
  const receipt = join(output, 'open-native.json');
  const previous = await readFile(receipt, 'utf8').then(JSON.parse).catch(error => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  const measurements = new Map(previous.filter(item => item.interactionHints === false).map(item => [item.key, item]));
  for (const current of openCases) {
    const { board, key, target, nested, source, hover } = current;
    if (measurements.has(key) && process.env.TESSERA_REUSE_NATIVE_OPEN === '1') continue;
    const origin = light.boards[board];
    const url = new URL(viewer);
    url.searchParams.set('frame-id', origin.id);
    const surface = page.locator(`[id="screenshot-${origin.id}"]`);
    for (let attempt = 0; attempt < 3; attempt++) {
      await page.goto('about:blank');
      await page.goto(url.href, { waitUntil: 'domcontentloaded' });
      try { await surface.waitFor({ timeout: 20_000 }); break; }
      catch (error) { if (attempt === 2) throw error; }
    }
    assert.equal(new URL(page.url()).searchParams.get('file-id'), url.searchParams.get('file-id'));
    await page.getByRole('button', { name: 'Interactions', exact: true }).dispatchEvent('click');
    await page.getByText("Don't show interactions", { exact: true }).dispatchEvent('click');
    await page.locator('#viewer-section svg rect[pointer-events="all"]').first().waitFor();
    let base = await surface.boundingBox();
    if (Math.abs(base.y - Math.round(base.y)) > 0.01) {
      const viewport = page.viewportSize();
      await page.setViewportSize({ width: viewport.width, height: viewport.height + 1 });
      base = await surface.boundingBox();
    }
    assert(Math.abs(base.width - origin.bounds.width) < 1);
    const openLayer = origin.layers.find(item => item.name === source);
    assert(openLayer, source);
    const bounds = openLayer.bounds;
    const activation = [base.x + bounds.x - origin.bounds.x + bounds.width / 2, base.y + bounds.y - origin.bounds.y + bounds.height / 2];
    if (hover) await page.mouse.move(...activation);
    else await page.mouse.click(...activation);
    const first = page.locator(`[id="overlay-${light.boards[target].id}"]`);
    await first.waitFor();
    if (nested) {
      const child = light.boards[target].layers.find(item => item.name === 'Open size guide');
      const dialog = await first.boundingBox();
      const source = light.boards[target].bounds;
      await first.locator('svg rect[pointer-events="all"]').first().waitFor();
      await page.mouse.click(dialog.x + child.bounds.x - source.x + child.bounds.width / 2,
        dialog.y + child.bounds.y - source.y + child.bounds.height / 2);
      await page.locator(`[id="overlay-${light.boards[nested].id}"]`).waitFor();
    }
    await page.getByRole('button', { name: '100%' }).waitFor();
    const states = await page.locator('#viewer-section [id^="overlay-"]').evaluateAll(elements => elements.map(element => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { id: element.id.substring(8), x, y, width, height };
    }));
    const positions = states.map(({ id, x, y, width, height }) => ({ id, x: x - base.x, y: y - base.y, width, height }));
    const dim = await page.locator('#viewer-section [class*="viewer-overlay-background"]').evaluateAll(elements => elements.map(el => getComputedStyle(el).backgroundColor));
    const clip = { x: Math.round(base.x), y: Math.round(base.y), width: Math.round(base.width), height: Math.round(base.height) };
    await page.evaluate(async () => { await document.fonts.ready; await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); });
    const png = await page.screenshot({ clip, path: join(output, `penpot-open-${key}.png`) });
    measurements.set(key, { key, board, positions, dim, clip, viewerOrigin: [base.x, base.y], interactionHints: false,
      sha256: createHash('sha256').update(png).digest('hex') });
    await writeFile(receipt, `${JSON.stringify([...measurements.values()], null, 2)}\n`);
    console.log(`${key}: measured ${positions.length} actual native overlay(s).`);
  }
} finally { await browser.close(); }
