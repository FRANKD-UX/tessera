import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const [native, browser] = process.argv.slice(2);
assert(native && browser, 'Pass the native and browser evidence directories.');
const sequences = JSON.parse(await readFile(join(browser, 'animation-comparison.json'), 'utf8'));
const frames = [];
for (const { key, samples = [] } of sequences) for (const frame of samples) {
  const [expected, actual] = await Promise.all([join(native, frame.nativeFile), join(browser, frame.reactFile)]
    .map(async path => PNG.sync.read(await readFile(path))));
  assert.deepEqual([actual.width, actual.height], [expected.width, expected.height]);
  const differing = pixelmatch(expected.data, actual.data, null, expected.width, expected.height, { threshold: .1, includeAA: true });
  frames.push({ case: key, fraction: frame.fraction, nativeFile: frame.nativeFile, reactFile: frame.reactFile,
    differing, differingFraction: differing / (expected.width * expected.height), observableTracks: frame.players.filter(track => track.comparable).length });
}
await writeFile(join(browser, 'normalized-frame-pixels.json'), `${JSON.stringify({ threshold: .1, includeAA: true,
  note: 'Raw full-raster comparisons, including places where a native surface was unobservable. The 1% gate applies to settled states.', frames }, null, 2)}\n`);
