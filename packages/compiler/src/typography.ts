// hhea metrics of the exact Source Sans Pro Regular 1.050 face qualified by the exporter.
const unitsPerEm = 2048;
const ascentUnits = 1950;
const descentUnits = 702;
// Penpot's public position-data bounds round to hundredths before unioning the runs.
const boundsPrecisionCssPx = 0.02;

export function webglBaselineScale(lineHeight: number) {
  return (lineHeight + (ascentUnits - descentUnits) / unitsPerEm) / 2;
}

/** Penpot 2.20.0 WebGL baseline for one untransformed run of the qualified face. */
export function singleLineBaseline(fontSize: number, lineHeight: number, measuredHeight: number): number | undefined {
  const ascent = fontSize * ascentUnits / unitsPerEm;
  const descent = fontSize * descentUnits / unitsPerEm;
  const authorHeight = fontSize * lineHeight;
  if (authorHeight < 1 || Math.abs(measuredHeight - (ascent + descent)) > boundsPrecisionCssPx) return undefined;
  // Skia applies half of the signed extra leading above the ascent, then snaps the painted baseline.
  return Math.round(fontSize * webglBaselineScale(lineHeight));
}
