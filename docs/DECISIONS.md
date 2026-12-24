# Architecture decisions

## Accepted product direction

- Independent Penpot plugin; no ADA integration in the initial release.
- React + TypeScript + Vite standalone project export.
- Deterministic conversion with no inference or Penpot dependency in the exported application's runtime.
- Preserve authored design and supported behavior; diagnose unsupported features.
- Inspect actual Penpot APIs and existing code generation before deciding whether to reuse or implement conversion.

## M0 decisions — accepted for M1 scope

| Decision | Recommendation and evidence | Disposition / remaining qualification |
| --- | --- | --- |
| **M0-01 — Version and public boundary** | Qualify self-hosted Penpot 2.20.0 first with `content:read`, `library:read`, and `allow:downloads`; use a versioned adapter. The [matrix](discovery/M0-CAPABILITY-MATRIX.md) separates declared, source-backed and live results. | Accepted: Penpot 2.20.0 first; no private API fallback. |
| **M0-02 — Native reuse** | Capture public HTML/CSS/SVG/font outputs alongside structured metadata. Use snippets as a browser baseline and vetted value/asset candidates; keep React reuse and semantics driven by typed metadata. The [audit](discovery/M0-PENPOT-ENGINE-AUDIT.md) explains differences from Inspect and the absence of a standalone engine boundary. | Gate individual native inputs on parsing, stable source associations, local bytes/licenses and browser parity. |
| **M0-03 — Capture and emission** | Use the proposed [architecture](architecture/ARCHITECTURE.md) and [IR](architecture/INTERMEDIATE-REPRESENTATION.md). Generate editable React/CSS deterministically with explicit feature diagnostics. Assemble the ZIP locally in the UI; native Penpot file export is not the project ZIP. | Accepted diagnostic approach for unavailable override provenance, fonts, crop and anchored overlays. Pin production dependencies after qualification. |
| **M0-04 — Licenses** | Adopt Apache-2.0 for independently authored Tessera software and MIT for Tessera scaffold copied into exports. Use the installed host rather than distributing Penpot's MPL-covered implementation. See the [licensing review](discovery/M0-LICENSING-REVIEW.md). | Licensing direction accepted; confirm rights holders and scope before application. No license has been applied. |
| **M0-05 — Fidelity** | Adopt the spec's proposed per-fixture 1% pixel budget at 0.1 threshold, 2 CSS px key geometry, and ±50 ms timing for supported transitions. See the [strategy](testing/VISUAL-FIDELITY-STRATEGY.md). | Verify fonts, renderer and behavior; owner approval required for threshold changes. |

See the [M0 handoff](handoffs/M0-STAKEHOLDER-REVIEW.md) for qualification evidence, remaining blockers and the M1 scope proposal. M1 is authorized under the [M0 acceptance record](handoffs/M0-ACCEPTANCE.md); M2 remains gated.

Acceptance is scoped to discovery and architecture; no production export, broader visual fidelity or interaction replay has been qualified.
