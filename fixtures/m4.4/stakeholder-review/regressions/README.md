# M4.4 affected-path regression matrix

The controls use the same installed Tessera build and one existing dedicated Chrome tab. An unchanged source fixture and previously accepted native references can be reused where indicated; each fresh control captures a new Tessera export and runs it independently. Earlier milestone artifacts are retained in their original directories.

| Control | Fresh checks | Reference source |
| --- | --- | --- |
| MERIDIAN | [Installed export and 24 comparisons](meridian-metrics.json), worst 0.883% and 0.016 CSS px; [navigation/history, deep refresh, and theme](meridian-navigation.json), and [responsive transitions](meridian-viewports.json) passed. | [Accepted M4.3 native references](../../../m4.3/stakeholder-review/) |
| MONOGRAPH | [Both preview modes and the resized Tablet reference](monograph-metrics.json), worst 0.865% and 0.016 CSS px; [ten-width responsive transitions](monograph-viewports.json) passed. | [Accepted M4.2 native references](../../../m4.2/stakeholder-review/) |
| ATLAS | [Native and compact layout](atlas-layout.json), worst 0.842% and 0.032 CSS px; [intrinsic content reflow](atlas-content-reflow.json) increased the card height and moved both following cards by 38 CSS px. | [Accepted M4.1 native references](../../../m4.1/stakeholder-review/) |
| VERTEX | [Installed export in both themes](vertex-metrics.json), worst 0.767% Light and 0.395% Dark; [theme switching](vertex-themes.json), [token propagation](vertex-tokens.json) and [component propagation](vertex-components.json) passed. | [Accepted M3.6 native references](../../../m3.6/stakeholder-review/) |
| FORMA | [Installed export and visual match](forma-metrics.json), 0.414% and 0.016 CSS px worst; [component modules and typed variants](forma-components.json), nested slots and source-linked overrides passed. | [Accepted M3.5 native reference](../../../m3.5/stakeholder-review/) |
| M2 | [Installed single-board export in development and production](m2-single-board.json), 0.148% and 0 CSS px. | Fresh 1× Penpot reference from the accepted synthetic board |

The [earlier qualification matrix](../../../../docs/testing/M3-CAPABILITY-AND-READINESS.md) and [M4.3 handoff](../../../../docs/handoffs/M4.3-NAVIGATION-AND-ROUTING.md) retain unaffected evidence. No dependency was added. Lockfile-only npm audit is distinct from the outstanding live dependency-audit limitation.

The first MONOGRAPH attempt hit a transient missing Playwright download file. The harness now copies actual downloads to a fresh local artifact directory and retries transient file loss. The retry ran the full MONOGRAPH export and matched two independent downloads.

All six affected controls passed. The [sequential run log](live-checks.txt) includes the retry and successful checks.

## Reproduction

Use each milestone's disposable workspace and reference directories, assign distinct `TESSERA_EVIDENCE_DIR` paths, and run the tests sequentially with the same `TESSERA_CDP_URL`:

1. [MERIDIAN](../../../../docs/handoffs/M4.3-NAVIGATION-AND-ROUTING.md#reproduce): `node tests/e2e/meridian-author.mjs 'Select boards'`, then `TESSERA_MERIDIAN_PORT_BASE=19057 node tests/e2e/meridian-routing.mjs`.
2. [MONOGRAPH](../../../../docs/handoffs/M4.2-RESPONSIVE-LAYOUTS.md#reproduce): `node tests/e2e/monograph-author.mjs 'Select boards'`, then `TESSERA_RESPONSIVE_PORT_BASE=19049 node tests/e2e/responsive-layout.mjs`.
3. [ATLAS](../../../../docs/handoffs/M4.1-NATIVE-LAYOUT.md#reproduce): `TESSERA_LAYOUT_PORT_BASE=19042 TESSERA_KEEP_REVIEW=1 node tests/e2e/native-layout.mjs`, followed by `node tests/e2e/atlas-content-change.mjs` against that run's preview and installed extraction.
4. [VERTEX](../../../../docs/handoffs/M3.6-INTEGRATED-QUALIFICATION.md#reproduce): `TESSERA_THEME_FIXTURE=vertex TESSERA_THEME_PORT_BASE=19033 npm run test:themes` with the saved `TESSERA_REFERENCE_DIR`.
5. [FORMA](../../../../docs/handoffs/M3.5-COMPONENTS-AND-VARIANTS.md#reproduce): `TESSERA_VISUAL_FIXTURE=components TESSERA_BOARD_LABEL='FORMA — Objects for living' npm run test:export` with its accepted native reference directory.
6. [M2](../../../../docs/handoffs/M2-STAKEHOLDER-REVIEW.md#reproduce): open the original board and run the default `npm run test:export` with the read-only native probe running.
