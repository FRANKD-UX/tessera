#!/usr/bin/env bash
set -euo pipefail
: "${TESSERA_WORKSPACE_URL:?Set the disposable source workspace URL}"
: "${TESSERA_CDP_URL:?Set the existing dedicated Chrome CDP endpoint}"
work=${TESSERA_REGRESSION_DIR:-/tmp/opencode/tessera-m45/regressions}
first=${TESSERA_START_AT:-1}
unset TESSERA_KEEP_REVIEW TESSERA_REUSE_CAPTURE
mkdir -p "$work"

replay() {
  local fixture=$1 snapshot=$2 name=$3 output=$4
  mkdir -p "$output"
  cp "$fixture/$snapshot" "$output/$snapshot"
  node tests/e2e/recompile-capture.mjs "$fixture/$snapshot" "$fixture/$name" "$output/$name" > "$output/recompilation.json"
}

if (( first <= 1 )); then
  source_dir=fixtures/m4.4/stakeholder-review; evidence=$work/velora
  replay "$source_dir" interaction.ir.json velora-react-project.zip "$evidence"
  jq '{sha256, origin: .method}' "$evidence/recompilation.json" > "$evidence/capture.json"
  TESSERA_REUSE_CAPTURE=1 TESSERA_NATIVE_REFERENCE_DIR="$source_dir" TESSERA_EVIDENCE_DIR="$evidence" node tests/e2e/velora-overlays.mjs
fi
if (( first <= 2 )); then
  source_dir=fixtures/m4.3/stakeholder-review; evidence=$work/meridian
  replay "$source_dir" routing.ir.json meridian-react-project.zip "$evidence"
  jq --slurpfile recompiler "$evidence/recompilation.json" '.originalZipSha256 = $recompiler[0].sha256' "$source_dir/route-configuration.json" > "$evidence/route-configuration.json"
  TESSERA_REUSE_CAPTURE=1 TESSERA_NATIVE_REFERENCE_DIR="$source_dir" TESSERA_MERIDIAN_PORT_BASE=19057 TESSERA_EVIDENCE_DIR="$evidence" node tests/e2e/meridian-routing.mjs
fi
if (( first <= 3 )); then
  source_dir=fixtures/m4.2/stakeholder-review; evidence=$work/monograph
  replay "$source_dir" responsive.ir.json monograph-react-project.zip "$evidence"
  jq --slurpfile recompiler "$evidence/recompilation.json" '.zipSha256 = $recompiler[0].sha256' "$source_dir/mapping.json" > "$evidence/mapping.json"
  TESSERA_REUSE_CAPTURE=1 TESSERA_NATIVE_REFERENCE_DIR="$source_dir" TESSERA_RESPONSIVE_PORT_BASE=19049 TESSERA_EVIDENCE_DIR="$evidence" node tests/e2e/responsive-layout.mjs
fi
if (( first <= 4 )); then
  source_dir=fixtures/m4.1/stakeholder-review; evidence=$work/atlas
  replay "$source_dir" captured-layout.ir.json atlas-react-project.zip "$evidence"
  TESSERA_REUSE_CAPTURE=1 TESSERA_KEEP_REVIEW=1 TESSERA_LAYOUT_PORT_BASE=19042 TESSERA_NATIVE_REFERENCE_DIR="$source_dir" TESSERA_EVIDENCE_DIR="$evidence" node tests/e2e/native-layout.mjs
  pid=$(ss -lntp 'sport = :19043' | sed -n 's/.*pid=\([0-9]*\).*/\1/p' | head -1)
  installed=$(readlink "/proc/$pid/cwd")
  [[ "$installed" == /tmp/opencode/atlas-qualification-*/original ]]
  group=$(ps -o pgid= -p "$pid" | tr -d ' ')
  trap 'kill -TERM -- -"$group" 2>/dev/null || true' EXIT
  TESSERA_LAYOUT_PREVIEW=http://127.0.0.1:19043 TESSERA_INSTALLED_PROJECT="$installed" TESSERA_EVIDENCE_DIR="$evidence" node tests/e2e/atlas-content-change.mjs
  kill -TERM -- -"$group"
  trap - EXIT
fi
if (( first <= 5 )); then
  vertex=${TESSERA_VERTEX_WORKSPACE_URL:-$(node tests/e2e/create-synthetic-draft.mjs)}
  VERTEX_PAGE=$(node -p 'new URL(process.argv[1]).searchParams.get("page-id")' "$vertex") node fixtures/m3.6/serve-author.mjs &
  author=$!
  trap 'kill "$author" 2>/dev/null || true' EXIT
  TESSERA_WORKSPACE_URL="$vertex" TESSERA_THEME_FIXTURE=vertex TESSERA_AUTHOR_FIXTURE=1 TESSERA_THEME_PORT_BASE=19033 TESSERA_EVIDENCE_DIR="$work/vertex" npm run test:themes
  kill "$author"
  trap - EXIT
fi
if (( first <= 6 )); then
  forma=${TESSERA_FORMA_WORKSPACE_URL:-$(node tests/e2e/create-synthetic-draft.mjs)}
  FORMA_PAGE=$(node -p 'new URL(process.argv[1]).searchParams.get("page-id")' "$forma") node fixtures/m3.5/serve-author.mjs &
  author=$!
  trap 'kill "$author" 2>/dev/null || true' EXIT
  export TESSERA_NATIVE_REFERENCE_DIR="$work/forma-native"
  TESSERA_WORKSPACE_URL="$forma" TESSERA_EVIDENCE_DIR="$TESSERA_NATIVE_REFERENCE_DIR" node tests/e2e/forma-reference.mjs author
  TESSERA_WORKSPACE_URL="$forma" TESSERA_EVIDENCE_DIR="$TESSERA_NATIVE_REFERENCE_DIR" node tests/e2e/forma-reference.mjs reference
  TESSERA_WORKSPACE_URL="$forma" TESSERA_VISUAL_FIXTURE=components TESSERA_BOARD_LABEL='FORMA — Objects for living' TESSERA_EVIDENCE_DIR="$work/forma" npm run test:export
  kill "$author"
  trap - EXIT
fi
if (( first <= 7 )); then
  source_dir=fixtures/m2/evidence; evidence=$work/m2
  replay "$source_dir" selected-board.ir.json tessera-react-project.zip "$evidence"
  cp "$source_dir/penpot-reference.png" "$evidence/"
  node --input-type=module - "$evidence" <<'JS'
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
const dir = process.argv[2];
const data = async name => readFile(join(dir, name));
const hash = data => createHash('sha256').update(data).digest('hex');
const ir = JSON.parse(await data('selected-board.ir.json'));
await writeFile(join(dir, 'capture-metadata.json'), JSON.stringify({ boardId: ir.boards[0].id, archiveSha256: hash(await data('tessera-react-project.zip')),
  referenceSha256: hash(await data('penpot-reference.png')), baselineEvidence: 'published-raster-only', note: 'Accepted M2 raster and geometry only; no raw SVG baseline measurements are published.' }));
JS
  TESSERA_REUSE_CAPTURE=1 TESSERA_EVIDENCE_DIR="$evidence" npm run test:export
fi
