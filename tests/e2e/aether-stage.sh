#!/usr/bin/env bash
set -euo pipefail
: "${TESSERA_EVIDENCE_DIR:?Set the installed-plugin evidence directory}"
: "${TESSERA_STAGE_DIR:?Set a persistent staging directory}"
evidence=$(realpath "$TESSERA_EVIDENCE_DIR")
work=$(realpath -m "$TESSERA_STAGE_DIR")
archive=$evidence/aether-react-project.zip
sha=$(sha256sum "$archive" | cut -d' ' -f1)
test "$sha" = "$(jq -r .sha256 "$evidence/capture.json")"
stage=$work/$sha
mkdir -p "$stage"
for stage_install in install ci; do
  if [[ -f "$stage/$stage_install.passed" ]]; then continue; fi
  project=$(mktemp -d "$stage/$stage_install.XXXXXX")
  unzip -q "$archive" -d "$project"
  npm --prefix "$project" "$stage_install" > "$stage/$stage_install.log" 2>&1
  printf '%s\n' "$project" > "$stage/$stage_install.passed"
done
project=$(cat "$stage/ci.passed")
npm --prefix "$project" run build > "$stage/build.log" 2>&1
node tests/e2e/audit-generated.mjs "$archive" "$project" "$evidence/generated-source-audit.json"
node --input-type=module - "$archive" "$project" "$evidence" <<'JS'
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { unzipSync } from 'fflate';
const [archive, project, output] = process.argv.slice(2);
const zip = readFileSync(archive), entries = unzipSync(zip);
const files = Object.keys(entries).filter(path => !path.endsWith('/'));
for (const path of files) assert.deepEqual(new Uint8Array(readFileSync(join(project, path))), entries[path], path);
const manifest = JSON.parse(readFileSync(join(project, 'export-manifest.json')));
const dist = join(project, 'dist');
const bundle = readdirSync(dist, { recursive: true }).filter(path => statSync(join(dist, path)).isFile()).map(path => {
  const bytes = readFileSync(join(dist, path));
  return { path, bytes: bytes.length, gzipBytes: gzipSync(bytes).length };
});
writeFileSync(join(output, 'performance.json'), `${JSON.stringify({ zipBytes: zip.length, generatedFiles: files.length,
  packagedAssetBytes: manifest.assets.reduce((sum, asset) => sum + entries[asset.path].length, 0),
  productionBytes: bundle.reduce((sum, item) => sum + item.bytes, 0), bundle }, null, 2)}\n`);
JS
printf '%s\n' "$project" > "$work/project"
