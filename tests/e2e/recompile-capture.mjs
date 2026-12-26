import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';
import { strFromU8, unzipSync } from 'fflate';

// Run the current compiler on a published, validated capture without changing that original archive.
const [irPath, originalPath, outputPath] = process.argv.slice(2);
assert(irPath && originalPath && outputPath, 'Pass the recorded IR, original ZIP and a separate output ZIP path.');
assert(outputPath !== originalPath);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const capture = await readFile(irPath, 'utf8');
const { assets } = JSON.parse(capture);
const original = await readFile(originalPath);
const files = unzipSync(original);
const manifest = JSON.parse(strFromU8(files['export-manifest.json']));
const attachments = [];
const permissions = new Map();
for (const asset of assets) {
  const published = manifest.assets.find(item => item.sources?.some(source => source.assetId === asset.id) || item.sha256 === asset.digest);
  assert(published && files[published.path], `No published asset matches ${asset.id}`);
  const data = files[published.path];
  assert.equal(sha(data), asset.digest, 'A normalized derivative cannot stand in for different captured bytes');
  const legacySwatch = published.rights === 'Original Tessera synthetic solid-color swatch' && published.notice === 'licenses/fixture-image.txt';
  const permission = published.sources?.find(source => source.assetId === asset.id)?.permission ?? (legacySwatch ? 'owned' : undefined);
  assert(permission === 'owned' || permission === 'redistribution-permitted', `No attested rights for ${asset.id}`);
  attachments.push({ id: asset.id, data });
  permissions.set(asset.digest, permission);
}
const vite = await createServer({ configFile: false, appType: 'custom', server: { middlewareMode: true, hmr: false, watch: null },
  ssr: { noExternal: ['@tessera/assets', '@tessera/compiler', '@tessera/ir'] } });
try {
  const { prepareExport, buildZip } = await vite.ssrLoadModule('/packages/exporter/src/index.ts');
  const prepared = prepareExport(capture, attachments, permissions);
  assert(!prepared.blocked, JSON.stringify(prepared.diagnostics.filter(item => item.severity === 'fatal')));
  const next = buildZip(prepared, true);
  assert.deepEqual(next, buildZip(prepareExport(capture, attachments, permissions), true));
  await writeFile(outputPath, next);
  console.log(JSON.stringify({ method: 'recompiled published capture', originalSha256: sha(original), sha256: sha(next), byteIdenticalCompilations: 2 }));
} finally { await vite.close(); }
