# M4.6 regression controls

The selection limit is the only production change in this checkpoint. The existing compiler and generated runtimes are unchanged. Each control was compiled twice from its preserved public IR and SHA-verified local asset bytes, with identical repeat compilations. These are compiler/exporter replays; the original M4.5 browser and native captures remain the evidence for their unchanged behavior.

| Control | Fresh replay | Accepted live evidence reused |
|---|---|---|
| KINETIC | [Byte-identical to accepted archive](kinetic.json) | [Motion, lifecycle and settled captures](../../../m4.5/stakeholder-review/) |
| VELORA | [Matches M4.5 replay exactly](velora.json) | [Overlay lifecycle and native rasters](../../../m4.5/stakeholder-review/regressions/) |
| MERIDIAN | [Matches M4.5 replay exactly](meridian.json) | [History, direct entry and theme](../../../m4.5/stakeholder-review/regressions/) |
| MONOGRAPH | [Matches M4.5 replay exactly](monograph.json) | [Responsive boundaries and resize](../../../m4.5/stakeholder-review/regressions/) |
| ATLAS | [Matches M4.5 replay exactly](atlas.json) | [Layout and content reflow](../../../m4.5/stakeholder-review/regressions/) |
| VERTEX | [One numeric literal differs](vertex.json); fresh [browser replay](vertex-browser/) passed in dev and preview (0.767% Light, 0.395% Dark, 0.016 CSS px worst), including theme, token and component controls. | [Fresh live M4.5 fixture](../../../m4.5/stakeholder-review/regressions/): the sole changed ZIP entry is `src/components/layers.tsx`; one radial gradient angle differs from `141.32753032851784` to `141.32753032851787` degrees. The replay reused the verified original native references. |
| FORMA | [Byte-identical to preserved M4.5 live export](forma.json) | [Component reuse, typed variants and overrides](../../../m4.5/stakeholder-review/regressions/) |
| M2 | [Matches M4.5 replay exactly](m2.json) | [Single-board dev and preview](../../../m4.5/stakeholder-review/regressions/) |

The JSON `originalSha256` refers to the archive used to supply byte-verified assets; for older controls it predates the M4.5 replay. Reproduce with `TESSERA_M45_SCRATCH=/tmp/opencode/tessera-m45 TESSERA_REGRESSION_DIR=/tmp/opencode/tessera-m46/regressions bash tests/e2e/aether-regressions.sh`.
