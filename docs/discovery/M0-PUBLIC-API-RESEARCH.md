# M0 — Public API research (2026-12-23)

Status: documentation-backed discovery; local runtime qualification pending. This supplements ENGINEERING-SPEC.md, not M0 acceptance.

## Evidence and decisions
- Native generators are documented: penpot.generateMarkup(shapes, {type: "html" | "svg"}), generateStyle(shapes, {type: "css", withPrelude, includeChildren}), generateFontFaces(shapes). Use as visual baseline, not a guarantee of fidelity. https://doc.plugins.penpot.app/interfaces/Penpot and https://doc.plugins.penpot.app/interfaces/Context
- Shape hierarchy, token references and interactions: https://doc.plugins.penpot.app/interfaces/ShapeBase
- Boards expose children and flex/grid metadata: https://doc.plugins.penpot.app/interfaces/Board
- Library components and tokens: https://doc.plugins.penpot.app/interfaces/Library ; variants: https://doc.plugins.penpot.app/interfaces/VariantContainer
- Token sets/themes and precedence: https://doc.plugins.penpot.app/interfaces/TokenCatalog and https://doc.plugins.penpot.app/interfaces/TokenTheme . Preserve names, ordering, active sets, aliases and resolved values; do not mutate themes to inspect them without authorization.
- Shape export returns bytes; supported formats include SVG and PNG: https://doc.plugins.penpot.app/interfaces/Image and https://doc.plugins.penpot.app/interfaces/Export . Original image-fill bytes, cropping and font redistribution still require verification.
- Prototype triggers/actions/delays: https://doc.plugins.penpot.app/interfaces/Interaction . Animation subtype coverage and browser equivalence remain unverified.
- Plugin installation, manifest, iframe and permissions: https://help.penpot.app/plugins/getting-started/ ; starter: https://github.com/penpot/penpot-plugin-starter-template . Serve local static plugin assets; request content:read, library:read if needed, and allow:downloads; no write permissions. Verify exact installed version and permissions.
- Upstream MPL 2.0: https://github.com/penpot/penpot/blob/develop/README.md ; https://www.mozilla.org/en-US/MPL/2.0/FAQ/ . Recommend Apache-2.0 for independently authored Tessera files, pending maintainer approval and dependency/license audit. No upstream source copying authorized.

## Proposed compiler design
Read selected boards and explicitly serialize API properties into a versioned IR; never assume proxy objects are serializable. Keep native markup/style output as reference and possible vetted emitter input. Parse HTML/CSS with structured parsers, sanitize, resolve assets locally, preserve source IDs, then emit editable JSX and reusable components. Do not use dangerouslySetInnerHTML or flatten boards. Compare native and semantic output against Penpot reference renders. Prefer authored flex/grid and tokens over absolute coordinates. Explicitly map responsive boards; no invented breakpoints. Emit diagnostics for inaccessible properties. Keep compiler pure and independent of Penpot. No AI inference in export.

## Remaining local M0 work (execution only)
1. Record installed Penpot and plugin-types versions; verify documented signatures against them.
2. Load a minimal read-only plugin using synthetic boards. Capture native HTML/CSS/font output, IR properties, asset bytes, and reference PNG.
3. Probe nested components, overrides, token aliases/themes, layout constraints, image fills/crop, and prototype action/animation fields. Record exact observed values and missing fields.
4. Test ZIP download permission and local asset resolution; inspect generated CSS/HTML for remote dependencies and unsafe content.
5. Produce a clean native baseline render and compare it to Penpot at identical viewport/fonts. Report deviations, not just screenshots.
6. Record evidence and capability status (documented, runtime verified, partial, inaccessible). Resolve license and architectural decisions with owner before M1.

No live Penpot tests, pinned upstream source audit, or implementation completed in this research pass. Do not repeat broad research; investigate only specific gaps surfaced by local probes. No paid budget granted.
