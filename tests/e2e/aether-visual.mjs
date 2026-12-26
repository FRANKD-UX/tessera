import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { raster } from './kinetic-motion-samples.mjs';

export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const options = { threshold: .1, includeAA: true };
const dimensions = ['x', 'y', 'width', 'height'];
const delta = (a, b) => b ? Math.max(...dimensions.map(key => Math.abs(a[key] - b[key]))) : null;

function region(image, box) {
  const x = Math.max(0, Math.floor(box.x)), y = Math.max(0, Math.floor(box.y));
  const width = Math.min(image.width, Math.ceil(box.x + box.width)) - x;
  const height = Math.min(image.height, Math.ceil(box.y + box.height)) - y;
  return width > 0 && height > 0 ? { x, y, width, height } : null;
}

function crop(image, { x, y, width, height }) {
  const result = new PNG({ width, height });
  PNG.bitblt(image, result, x, y, width, height, 0, 0);
  return result.data;
}

export async function visualCase({ page, native, output, name, file, sha256, board, panels = [], nodeIds, masks }) {
  const bytes = await readFile(join(native, file));
  assert.equal(digest(bytes), sha256, file);
  const expected = PNG.sync.read(bytes);
  const base = await page.locator('main').boundingBox();
  const actual = PNG.sync.read(await raster(page, { ...base, width: expected.width, height: expected.height }, join(output, `react-${name}.png`)));
  const diff = new PNG({ width: expected.width, height: expected.height });
  const pixels = pixelmatch(expected.data, actual.data, diff.data, expected.width, expected.height, options);
  await writeFile(join(output, `diff-${name}.png`), PNG.sync.write(diff));
  const geometry = await page.evaluate(() => {
    const main = document.querySelector('main'), base = main.getBoundingClientRect();
    const rect = el => { const { x, y, width, height } = el.getBoundingClientRect(); return { x: x - base.x, y: y - base.y, width, height }; };
    const select = selector => [...document.querySelectorAll(selector)];
    return { layers: Object.fromEntries(select('[data-source-id]').map(el => [el.dataset.sourceId, rect(el)])),
      panels: select('[data-overlay-board]').map(el => ({ ...rect(el), id: el.dataset.overlayBoard })),
      clips: Object.fromEntries(select('[data-source-id]').flatMap(el => {
        const style = getComputedStyle(el);
        return style.overflow === 'hidden' ? [[el.dataset.sourceId, [style.borderTopLeftRadius, style.borderTopRightRadius,
          style.borderBottomRightRadius, style.borderBottomLeftRadius].map(parseFloat)]] : [];
      })), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, transform: getComputedStyle(main).transform };
  });
  const features = board.layers.filter(layer => layer.visible !== false && layer.id !== board.id).map(layer => {
    const box = { ...layer.bounds, x: layer.bounds.x - board.bounds.x, y: layer.bounds.y - board.bounds.y };
    const slice = region(expected, box), id = nodeIds.get(layer.id), mask = masks.get(id);
    // The mask source does not paint. Its box and corner values are represented by the corresponding overflow clip.
    const measuredOn = mask?.group ?? id;
    const generated = geometry.layers[measuredOn];
    const clip = mask ? geometry.clips[measuredOn] : null;
    const clipDelta = mask && clip?.length === 4 ? Math.max(...clip.map((radius, index) => Math.abs(radius - mask.radii[index]))) : null;
    const changed = slice && pixelmatch(crop(expected, slice), crop(actual, slice), null, slice.width, slice.height, options);
    const boxDelta = delta(box, generated);
    return { name: layer.name, sourceId: layer.id, expected: box, generated,
      ...(mask && { measuredOn, clip, expectedRadii: mask.radii }),
      delta: mask ? (boxDelta === null || clipDelta === null ? null : Math.max(boxDelta, clipDelta)) : boxDelta,
      differingPixels: changed, fraction: slice && changed / (slice.width * slice.height) };
  });
  const overlays = panels.map((item, index) => {
    const generated = geometry.panels[index];
    const slice = region(expected, item);
    const changed = slice && pixelmatch(crop(expected, slice), crop(actual, slice), null, slice.width, slice.height, options);
    return { expected: item, generated, delta: generated?.id.endsWith(item.id) ? delta(item, generated) : null,
      differingPixels: changed, fraction: slice && changed / (slice.width * slice.height) };
  });
  const fraction = pixels / (expected.width * expected.height);
  const boardDelta = delta({ x: 0, y: 0, width: board.bounds.width, height: board.bounds.height }, { ...base, x: 0, y: 0 });
  const measurements = [...features, ...overlays];
  const maxGeometry = Math.max(boardDelta, ...measurements.flatMap(item => item.delta === null ? [] : [item.delta]));
  const passed = fraction <= .01 && maxGeometry <= 2 && measurements.every(item => item.delta !== null) &&
    overlays.length === geometry.panels.length && geometry.overflow === 0 && geometry.transform === 'none';
  return { name, nativeFile: file, width: expected.width, height: expected.height, pixels, fraction, maxGeometry, passed,
    overflow: geometry.overflow, transform: geometry.transform, features, overlays };
}
