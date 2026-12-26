# M4.3 affected-path regressions

All requested affected paths were rerun in one dedicated Chrome tab, sequentially with the M4.3 production plugin. The accepted reference sets and historical evidence remain in their original milestone directories.

| Control | Fresh evidence | Reused baseline |
| --- | --- | --- |
| MONOGRAPH responsive single page | [Visual metrics, including the 1024 px same-board comparison](monograph-metrics.json) and [ten-width transitions](monograph-viewports.json). Worst 0.865% and 0.016 CSS px. | [Accepted M4.2 Light/Dark and 1024 px native sources](../../../m4.2/stakeholder-review/) |
| ATLAS native layout and intrinsic content reflow | [Native/compact visual metrics](atlas-layout.json), worst 0.842% and 0.032 CSS px; [the longer description](atlas-content-reflow.json) increased the card height and moved both following cards by 38 CSS px. | [Accepted M4.1 native references](../../../m4.1/stakeholder-review/) |
| VERTEX integrated themes and components | [Visual metrics](vertex-metrics.json), worst 0.767% Light and 0.395% Dark, 0.016 CSS px combined; [theme switching](vertex-themes.json), [token propagation](vertex-tokens.json), and [component propagation](vertex-components.json). | [Accepted M3.6 fixture](../../../m3.6/stakeholder-review/) and its hash-verified Light/Dark native exports. |
| FORMA reusable components | [Visual metrics](forma-metrics.json), worst 0.414% and 0.016 CSS px; [component modules, typed variants, nested slots and overrides](forma-components.json). | [Accepted M3.5 fixture](../../../m3.5/stakeholder-review/) and its native reference, matched by source board ID. |
| M2 single board | [Independent development and production metrics](m2-single-board.json), 0.148% and 0 CSS px. The retry used the same ZIP checksum and passed after a native-reference UI timeout on the first run. | [Accepted board and M2 method](../../../../docs/handoffs/M2-STAKEHOLDER-REVIEW.md); a fresh native reference was taken. |

The unaffected controls retain their [historical M1–M3 qualification](../../../../docs/testing/M3-CAPABILITY-AND-READINESS.md) and [M4.1 coverage](../../../../docs/handoffs/M4.1-NATIVE-LAYOUT.md). The new routed configuration is opt-in, and the fresh tests cover the existing entry points affected by capture, component generation, theming and responsive composition. The outstanding live dependency-audit limitation is recorded in the [M4.3 handoff](../../../../docs/handoffs/M4.3-NAVIGATION-AND-ROUTING.md).

## Reproduction

Follow the linked milestone procedures using their disposable workspace and native reference directories. Execute one control at a time in the same authenticated qualification tab and give each control its own `TESSERA_EVIDENCE_DIR`.

1. [MONOGRAPH](../../../../docs/handoffs/M4.2-RESPONSIVE-LAYOUTS.md#reproduce): run `node tests/e2e/monograph-author.mjs 'Select boards'`, then `TESSERA_RESPONSIVE_PORT_BASE=19049 node tests/e2e/responsive-layout.mjs`.
2. [ATLAS](../../../../docs/handoffs/M4.1-NATIVE-LAYOUT.md#reproduce): run `TESSERA_LAYOUT_PORT_BASE=19042 TESSERA_KEEP_REVIEW=1 node tests/e2e/native-layout.mjs`, then `node tests/e2e/atlas-content-change.mjs` with the preview and installed extraction from that run.
3. [VERTEX](../../../../docs/handoffs/M3.6-INTEGRATED-QUALIFICATION.md#reproduce): set `TESSERA_REFERENCE_DIR` to the saved native references. Run `TESSERA_THEME_FIXTURE=vertex TESSERA_THEME_PORT_BASE=19033 npm run test:themes`.
4. [FORMA](../../../../docs/handoffs/M3.5-COMPONENTS-AND-VARIANTS.md#reproduce): run `TESSERA_VISUAL_FIXTURE=components TESSERA_BOARD_LABEL='FORMA — Objects for living' npm run test:export`.
5. [M2](../../../../docs/handoffs/M2-STAKEHOLDER-REVIEW.md#reproduce): select the original M2 board on the test workspace page and run `npm run test:export` with the default single-board profile.

See the [sequential run log](live-checks.txt) for actual results.
