import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const { TESSERA_CDP_URL: cdp, TESSERA_VIEWER_URL: viewer, TESSERA_NATIVE_REFERENCE_DIR: output, TESSERA_PROBE_OUTPUT: probeFile } = process.env;
assert(cdp && viewer && output && probeFile && new URL(viewer).origin === 'http://localhost:19001');
assert(['127.0.0.1', 'localhost'].includes(new URL(cdp).hostname));
const probe = JSON.parse(await readFile(probeFile, 'utf8'));
const browser = await chromium.connectOverCDP(cdp);
try {
  const [context] = browser.contexts();
  assert.equal(context.pages().length, 1);
  const [page] = context.pages();
  const url = new URL(viewer);
  url.searchParams.set('frame-id', probe.source);
  const observations = [];
  const points = [{ key: 'manual', y: 163, want: [127, 64] },
    { key: 'board-alignment', y: 232, want: [360, 450] }, { key: 'custom-anchor-public-round-trip', y: 92, want: [720, 0] }];
  for (const point of points) {
    await page.goto(url.href, { waitUntil: 'domcontentloaded' });
    const base = page.locator('[class*="viewport-container"]').first();
    await base.locator('svg rect[pointer-events="all"]').first().waitFor();
    const source = await base.boundingBox();
    assert.equal(source.width, 960);
    // Dispatch on the actual viewer hotspot to exercise Click separately from the other authored
    // mouse events on the same layer. Penpot starts a Click action on pointer down.
    await base.locator('svg rect[pointer-events="all"]').evaluateAll((rects, y) => {
      const hit = rects.find(rect => {
        const bounds = rect.getBBox(); return bounds.x < 130 && bounds.x + bounds.width > 130 && bounds.y < y && bounds.y + bounds.height > y;
      });
      if (!hit) throw Error('Expected a rendered viewer hotspot.');
      hit.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0, buttons: 1 }));
    }, point.y);
    const overlay = page.locator(`[id="overlay-${probe.destinations.overlay}"]`);
    await overlay.waitFor({ timeout: 10_000 });
    const result = await overlay.boundingBox();
    const observed = [result.x - source.x, result.y - source.y];
    assert(observed.every((value, index) => Math.abs(value - point.want[index]) < 1), `${point.key}: ${observed}`);
    observations.push({ placement: point.key, nativePositionCssPx: observed, boardSize: [source.width, source.height],
      overlaySize: [result.width, result.height], getterAnchor: point.key.startsWith('custom') ? probe.requestedAnchor : null });
    console.log(`${point.key}: native viewer placed overlay at ${observed.join(', ')} CSS px.`);
  }
  await writeFile(join(output, 'native-anchor-probe.json'), `${JSON.stringify({ observations,
    customAnchorFinding: 'The viewer placed the API-provided top-right custom anchor at the base-board top-right instead.' }, null, 2)}\n`);
} finally { await browser.close(); }
