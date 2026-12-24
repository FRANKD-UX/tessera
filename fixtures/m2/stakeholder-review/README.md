# Fieldnotes — M2 visual stakeholder review

**Status: M2 awaits stakeholder acceptance.** This evidence uses the unchanged M2 checkout at `86111acc6f7372183e64f58887516d81a8137206`. Fieldnotes is a synthetic outdoor-journal section with a fixed 860×480 viewport, editable text, basic fills and geometry, and the verified 16×16 red PNG.

| Artifact | What it shows |
| --- | --- |
| [Original Penpot design](01-penpot-original.png) | Penpot's native 1× PNG of the selected board. |
| [Completed Tessera export](02-tessera-export.png) | The actual plugin's capture summary and completed download control. |
| [Expanded diagnostics](02b-tessera-diagnostics.png) | The expanded findings panel, including the image semantics warning and the acknowledged partial-export state. The complete findings are in `export-diagnostics.json` inside the ZIP. |
| [Generated React website](03-generated-react.png) | The 860×480 board rendered by Chrome from the extracted, unmodified project. |
| [Visual difference](04-visual-diff.png) and [metrics](visual-comparison.json) | Pixelmatch comparison of the two 860×480 board images. |
| [Actual exported project ZIP](fieldnotes-tessera-export.zip) | The byte-for-byte plugin download. SHA-256: `135f06ab900fe234f127d8ae6c468cafb51ba3fc635e6a6d221ea840eea4d071`. |

## Review procedure

1. In local Penpot 2.20.0, open the synthetic Fieldnotes board and select it. Build and open the [M2 plugin](../../../apps/plugin/README.md). Enable **Read Penpot-hosted PNG fills**, capture the selected board, review and acknowledge the partial-export findings, then build and download the ZIP. Capture the original board at 1× using the [read-only reference probe](../../../docs/discovery/m0-probe/README.md).
2. To review the published export without Penpot, extract `fieldnotes-tessera-export.zip` into an empty directory. From that directory, run `npm install` and `npm run dev`, then open the URL printed by Vite. The review used Node 22.23.4, npm 10.9.9 and Chrome 159.0.8154.112. No generated source was edited between download and render.
3. At a device scale of 1, wait for the local font and image to load. Capture the 860×480 board area in Chrome. Compare the two same-size PNGs with Pixelmatch at threshold `0.1`, with antialiasing differences included and no masked regions. The plugin screenshots show the iframe at its own size and are not part of this comparison.

## Observed discrepancy and limits

**12,073 of 412,800 pixels differed (2.92%)**, above the earlier **1%** visual benchmark. Every flagged pixel fell in a captured text box or within 3 pixels of one. The differences are visible primarily along glyph edges, with small vertical differences in some lines even though the bundled Source Sans Pro Regular loaded. The 3-pixel padding was used to locate differences after comparison; it is not a measured geometry deviation or an excluded region. This review did not establish a key-geometry tolerance for Fieldnotes.

The ZIP is marked **partial**, with warnings for the unread token catalog, unavailable general image crop information, and decorative image semantics. This static, single-board review does not qualify responsive layout, advanced typography, arbitrary assets or prototype behavior. It complements the [earlier M2 qualification](../../../docs/handoffs/M2-STAKEHOLDER-REVIEW.md); it neither reclassifies that fixture nor establishes a passing visual result for Fieldnotes.

## Public redistribution check

The five images were visually inspected and contain only the synthetic board, application output, or plugin content scoped to that board. The archive was opened and checked for integrity, paths, credential patterns and private locations. Its generated text is the synthetic Fieldnotes copy and its source IDs are opaque identifiers for this fixture. The only binary assets are the unchanged [original synthetic PNG](../../m1/source-image.png) and the [qualified Adobe Source Sans Pro Regular font](../../../packages/exporter/assets/README.md); their digests and redistribution notices match the bundled entries. The PNG screenshots contain no embedded text or EXIF metadata. Browser profiles, logs, the local workspace URL and the source capture JSON are excluded.
