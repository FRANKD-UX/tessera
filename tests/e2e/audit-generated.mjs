import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, posix, resolve } from 'node:path';
import { strFromU8, unzipSync } from 'fflate';

const [archive, stage, output] = process.argv.slice(2);
assert(archive && stage && output, 'Pass the original ZIP, its installed extraction, and the audit JSON path.');
const zip = await readFile(archive);
const entries = unzipSync(zip);
const sha256 = data => createHash('sha256').update(data).digest('hex');
const source = path => strFromU8(entries[path]);
const text = Object.keys(entries).filter(path => /\.(?:tsx?|css)$/.test(path));
for (const path of text) assert.equal(sha256(await readFile(join(stage, path))), sha256(entries[path]), `Generated source changed: ${path}`);
execFileSync(process.execPath, [resolve(stage, 'node_modules/typescript/bin/tsc'), '--noEmit', '--noUnusedLocals', '--noUnusedParameters'],
  { cwd: stage, stdio: 'inherit' });

const manifest = JSON.parse(source('export-manifest.json'));
const components = entries['src/components/component-manifest.json'] ? JSON.parse(source('src/components/component-manifest.json')) : { definitions: [], instances: [] };
const packageJson = JSON.parse(source('package.json'));
const usedByModule = new Map();
for (const path of text.filter(path => path.endsWith('.tsx'))) {
  const content = source(path);
  for (const match of content.matchAll(/import (\w+) from ['"]([^'"]+\.module\.css)['"]/g)) {
    const css = posix.normalize(`${dirname(path)}/${match[2]}`);
    const uses = usedByModule.get(css) ?? new Set();
    for (const reference of content.matchAll(new RegExp(`\\b${match[1]}\\.([\\w]+)`, 'g'))) uses.add(reference[1]);
    usedByModule.set(css, uses);
  }
}
const declarations = new Map();
const unusedCss = [];
let styleRules = 0;
for (const path of text.filter(path => path.endsWith('.module.css'))) {
  for (const [, selector, body] of source(path).matchAll(/^\s*\.([\w]+)\s*\{([^{}]*)\}/gm)) {
    styleRules++;
    const owners = declarations.get(body.trim()) ?? [];
    owners.push(`${path}:${selector}`);
    declarations.set(body.trim(), owners);
    if (!usedByModule.get(path)?.has(selector)) unusedCss.push(`${path}:${selector}`);
  }
}
const group = [...new Set(components.instances.map(item => item.file))].map(file => ({ file,
  uses: components.instances.filter(item => item.file === file).length, bytes: entries[file]?.length,
  props: [...new Set(components.instances.filter(item => item.file === file).flatMap(item => item.props))], }));
const assetDigests = manifest.assets.map(asset => {
  assert.equal(sha256(entries[asset.path]), asset.sha256);
  assert(entries[asset.notice], `Missing packaged notice for ${asset.path}`);
  return { path: asset.path, type: asset.mime ?? 'font', sha256: asset.sha256, notice: asset.notice };
});
assert.equal(new Set(assetDigests.map(asset => asset.sha256)).size, assetDigests.length);
for (const file of group) assert(entries[file.file]);
const result = {
  originalZipSha256: sha256(zip), archiveFiles: Object.keys(entries).filter(path => !path.endsWith('/')).length,
  implementation: group, definitionCount: components.definitions.length, instanceCount: components.instances.length,
  styles: { standardClassRules: styleRules, identicalBodyGroups: [...declarations.values()].filter(items => items.length > 1),
    unusedStandardClasses: unusedCss, note: 'Static class references only; multi-selectors and global rules are outside this count.' },
  runtimeDependencies: packageJson.dependencies, toolDependencies: packageJson.devDependencies,
  noUnusedTypeScript: true, checkedSourcesUnmodified: text.length, sourceMapEntries: Object.keys(manifest.sourceMap).length,
  assetDigests, warnings: [...new Set(manifest.warnings)].sort(),
};
await writeFile(output, `${JSON.stringify(result, null, 2)}\n`);
console.log(`Audited ${result.archiveFiles} original files, ${result.instanceCount} addressed instance calls and ${assetDigests.length} verified local assets.`);
