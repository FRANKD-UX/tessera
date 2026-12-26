#!/usr/bin/env bash
set -euo pipefail
: "${TESSERA_REGRESSION_DIR:?Use the output of aether-regressions.sh}"
: "${TESSERA_WORKSPACE_URL:?Use the synthetic workspace URL}"
: "${TESSERA_CDP_URL:?Use the dedicated Chrome CDP endpoint}"
work=$TESSERA_REGRESSION_DIR
first=${TESSERA_START_AT:-1}
unset TESSERA_KEEP_REVIEW

run() {
  local project=$1 milestone=$2 ir=$3 archive=$4 runner=$5
  local accepted="fixtures/$milestone/stakeholder-review" output="$work/$project-browser"
  mkdir -p "$output"
  cp "$accepted/$ir" "$output/$ir"
  cp "$work/$project.zip" "$output/$archive"
  case "$project" in
    kinetic|velora) jq '{sha256, method}' "$work/$project.json" > "$output/capture.json" ;;
    meridian) jq --slurpfile replay "$work/$project.json" '.originalZipSha256 = $replay[0].sha256' "$accepted/route-configuration.json" > "$output/route-configuration.json" ;;
    monograph) jq --slurpfile replay "$work/$project.json" '.zipSha256 = $replay[0].sha256' "$accepted/mapping.json" > "$output/mapping.json" ;;
  esac
  TESSERA_REUSE_CAPTURE=1 TESSERA_EVIDENCE_DIR="$output" TESSERA_NATIVE_REFERENCE_DIR="$accepted" node "$runner"
}

if (( first <= 1 )); then
  TESSERA_KINETIC_PORT_BASE=19072 run kinetic m4.5 motion.ir.json kinetic-react-project.zip tests/e2e/kinetic-export.mjs
fi
if (( first <= 2 )); then
  run velora m4.4 interaction.ir.json velora-react-project.zip tests/e2e/velora-overlays.mjs
fi
if (( first <= 3 )); then
  TESSERA_MERIDIAN_PORT_BASE=19057 run meridian m4.3 routing.ir.json meridian-react-project.zip tests/e2e/meridian-routing.mjs
fi
if (( first <= 4 )); then
  TESSERA_RESPONSIVE_PORT_BASE=19049 run monograph m4.2 responsive.ir.json monograph-react-project.zip tests/e2e/responsive-layout.mjs
fi
