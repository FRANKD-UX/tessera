# Visual fidelity and standalone qualification

**Status:** Proposed, no fidelity pass at M0. Thresholds and fixture families come from the [engineering specification §8](../ENGINEERING-SPEC.md); the [capability matrix](../discovery/M0-CAPABILITY-MATRIX.md) determines which feature comparisons can be claimed.

## Reference and capture protocol

1. Create synthetic fixtures in the qualified self-hosted Penpot version. Record application build identity, renderer mode, board IDs, dimensions, scale, authored mappings, asset/font digests and redistributable sources. Export a native reference PNG at 1× for static boards; for prototype and viewport behaviors capture the Penpot browser preview with the same pinned browser and device scale as the generated app. Cross-check reference discrepancies before using a golden. No screenshots of private designs.
2. Pin OS/browser/fonts/device scale (`1` initially), locale, viewport, color scheme and motion preference. Use a dedicated browser context without extension, zoom or network fonts; install/pin the same authorized fonts for the source and generated reference environment. Use stable headless rendering configuration. Include board edge and approved overflow; do not adjust screenshots to hide cropping.
3. Start with a clean extracted ZIP in a fresh directory, run `npm install`, `npm run dev`, and `npm run build`. Serve the production build locally as a second runtime check. After installing dependencies, block external browser HTTP(S), WebSocket and font requests and fail on unexpected attempts. Wait for explicit readiness, `document.fonts.ready`, successful image decoding and stable layout. An asset decode/font load failure is a failed check.
4. Diff exactly matched viewport PNGs with a pinned comparator (for example, Pixelmatch with threshold `0.1` and explicit antialiasing configuration). Count all pixels in the denominator; require at most **1%** mismatching pixels per supported fixture/state; verify key box geometry within **2 CSS px** separately. Store raw, diff and overlay images. Report antialiasing effects with evidence. Any meaningful discrepancy such as swapped layers, clipped text, missing target or wrong color fails independent assertions even below threshold. Changes to thresholds or ignore regions require owner approval.
5. Use Playwright for action/keyboard assertions on supported explicit semantics and for pixel/geometry checks. Compare initial and final states and sampled intermediate states at fixed progress with the time source controlled where possible; also measure elapsed duration, inclusive/exclusive of delay as authored, using browser animation timelines/events in a separate timing assertion. Target **±50 ms** for measured authored duration. If Penpot preview timing cannot be controlled, report observed jitter and repeat with timestamped samples; do not approve motion based on static frames alone. Test `prefers-reduced-motion` separately.

## Qualification fixtures

| Fixture | Checks beyond pixel comparison |
| --- | --- |
| Landing page and dashboard | Layer order, section bounds, gradients, shadows, clipping, stroke placement, table/grid geometry and text wrap. Start M2 with one simple board; representative landing page at M6. |
| Text and media stress | Mixed type runs, whitespace, bidi/Unicode, licensed local font and missing font diagnostics; image crop/scale, vector safe export and deliberate unsupported mask. Check text content and editability. |
| Component gallery | Nested reused instances, variants and one explicit override; assert identity/props where supported and compare resolved visuals with the source. |
| Token themes | Sets with alias chains and overrides, theme switch, invalid reference/cycle. Assert emitted CSS custom properties and deterministic manifest as well as visible paint. |
| Layout and explicit responsive boards | Nested flex/grid, margins/gaps, fill/hug/fixed sizes, absolute child and constraints; compare desktop, tablet and mobile only where authored. No inference from unrelated boards. |
| Prototype | Board navigation, overlay placement/close and an animated transition, plus unsupported or unselected target. Assert timing, target and reduced-motion behavior. |
| Unsupported and invalid data | Inaccessible fields, malicious text/SVG/paths, asset limits, cancellation and empty selection. Assert safe diagnostics and no successful fatal export; validate that acknowledged exports advertise partial fidelity. |

Track each case against an FR and a named capability-matrix row; represent limited cases as expected diagnostic tests, not visual passes. Supported cases must pass their pixel, structure and behavior checks independently.

## Test layers and release artifacts

- **Vitest:** IR/schema/reference validation, stable paths/content across repeated runs, token precedence, layout mappings, escaping, diagnostics and cancellation boundaries.
- **Live integration:** plugin install with expected permissions, synthetic capture against pinned Penpot, image/vector bytes, bridge, ZIP download and read-only behavior. Mocks cover failure branches; actual host evidence establishes API support.
- **Playwright:** clean standalone install, develop/build/serve, visuals, prototype behavior and blocked external runtime requests. Record fixture-specific accessible semantics and module reuse; a pixel match alone does not establish an editable project.
- **Release evidence:** commit and export checksum, fixture data and rights, tool versions, profile/settings, commands and exit status, reference/output/diff images and geometry/motion reports, diagnostic inventory, lint/typecheck/build/test/dependency audit and owner disposition. Retain reproducible data rather than ephemeral local URLs. Owner signs off at M6.
