#!/usr/bin/env bash
set -euo pipefail
: "${TESSERA_M45_SCRATCH:?Set the preserved M4.5 scratch directory for VERTEX and FORMA}"
: "${TESSERA_REGRESSION_DIR:?Set the persistent M4.6 regression directory}"
output=$TESSERA_REGRESSION_DIR
mkdir -p "$output"
replay() {
  local name=$1 directory=$2 ir=$3 archive=$4
  local built="$output/$name.zip" report="$output/$name.json"
  node tests/e2e/recompile-capture.mjs "$directory/$ir" "$directory/$archive" "$built" > "$report.next"
  jq '. + {matchesControl: (.originalSha256 == .sha256)}' "$report.next" > "$report"
}
replay kinetic fixtures/m4.5/stakeholder-review motion.ir.json kinetic-react-project.zip
replay velora fixtures/m4.4/stakeholder-review interaction.ir.json velora-react-project.zip
replay meridian fixtures/m4.3/stakeholder-review routing.ir.json meridian-react-project.zip
replay monograph fixtures/m4.2/stakeholder-review responsive.ir.json monograph-react-project.zip
replay atlas fixtures/m4.1/stakeholder-review captured-layout.ir.json atlas-react-project.zip
replay vertex "$TESSERA_M45_SCRATCH/regressions/vertex" selected-board.ir.json vertex-react-project.zip
replay forma "$TESSERA_M45_SCRATCH/regressions/forma" selected-board.ir.json tessera-react-project.zip
replay m2 fixtures/m2/evidence selected-board.ir.json tessera-react-project.zip
