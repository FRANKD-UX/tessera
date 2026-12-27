# M5 — Security, reliability and testing

Execution criteria derived from the [README roadmap](../../README.md#roadmap) and [engineering specification §§4–8](../ENGINEERING-SPEC.md#4-functional-requirements). Prerequisite: [accepted M4.6 AETHER baseline](../handoffs/M4.6-ACCEPTANCE.md). Use the existing Penpot 2.20.0 instance, read-only plugin and one dedicated Chrome tab. Broad packaged release qualification remains M6.

| Increment | Acceptance gate |
|---|---|
| Validation and export safety | Reject malformed or over-limit wire/IR and invalid archive file plans; keep source strings separate from executable JSX/CSS/SVG/URL contexts. Verify strict origin/source checks on the iframe, Penpot's routed public transport on the host, and unchanged manifest permissions. Keep prior valid IR compatible. |
| Cancellation and recovery | Exercise capture cancellation, stale scope, late results and retry. A cancelled or failed packaging job must never expose a download; a new job must recover. Document non-abortable host reads. |
| Determinism and asset limits | Verify two actual downloads match byte-for-byte, and that accepted inputs produce the same bytes across time zones. Verify file/aggregate bounds, approved image digests and notices, decode limits, and no new export/runtime network dependency. |
| Dependency and licensing checks | Run live dependency audits for the pinned tool and exported app; no unresolved exploitable high/critical findings without owner disposition. Inventory dependency/copyleft/notice obligations and record any rights decisions outside agent authority. |
| Integrated qualification | Exercise the installed build and clean unmodified export: install/CI, strict TypeScript, dev/build/preview, AETHER responsive/interaction regressions and affected controls. Preserve 1% pixel/0.1 threshold with antialiasing, 2 CSS px geometry, and existing generated animation tolerances. Native elapsed timing stays inconclusive where the original observations were inconclusive. Publish check results, failures, screenshots and reproducible evidence. |

Keep editable React/TypeScript/CSS Modules, established layouts and visual/behavior scope, and local, inference-free exports. Reuse unchanged native raster and historical control evidence by checksum or byte comparison. No new authoring features, supported browsers, hosting, or licensing grants are implied by M5.
