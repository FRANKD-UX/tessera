import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const directory = process.argv[2];
assert(directory, 'Pass the KINETIC evidence directory.');
const data = JSON.parse(await readFile(join(directory, 'animation-comparison.json'), 'utf8'));
const result = [];
for (const sequence of data) for (const frame of sequence.samples) {
  const [native, react] = await Promise.all([frame.nativeFile, frame.reactFile].map(async file => PNG.sync.read(await readFile(join(directory, file)))));
  assert.equal(native.width, react.width);
  assert.equal(native.height, react.height);
  const differing = pixelmatch(native.data, react.data, null, native.width, native.height, { threshold: .1, includeAA: true });
  result.push({ case: sequence.key, fraction: frame.fraction, width: native.width, height: native.height, differing,
    differingFraction: differing / (native.width * native.height), visibleTrackMeasurements: frame.players.filter(item => item.comparable).length });
}
await writeFile(join(directory, 'normalized-frame-pixels.json'), `${JSON.stringify({ threshold: .1, includeAA: true,
  note: 'Raw frame differences (including native surfaces that were unavailable). The 1% gate applies to comparable settled states only.', frames: result }, null, 2)}\n`);
