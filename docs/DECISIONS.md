# Architecture decisions

## First distribution: approved licensing and release boundary

- Frank accepted the final distribution qualification at `e3882bd` and authorized `v0.1.0` at `0b443b3` with the three pinned assets. Publication and anonymous verification are complete; see the [publication record](handoffs/TESSERA-0.1.0-PUBLICATION.md). The initial roadmap is closed. Default-branch integration is a separate decision.

- Frank explicitly confirmed authority and approved Apache-2.0 for original tool code, MIT for original scaffold copied into exports, and artifact-specific notices subject to third-party terms. Use Frank as named in the approval. [Scope and notices](../LICENSING.md) exclude user designs, dependency code, fonts and media from these grants.
- Qualify the existing plugin version `0.1.0` as a separately named distribution. Preserve `m6-accepted` and its original artifacts and keep the final publication decision separate. The distribution change adds the two scoped scaffold notice files to new exports and replaces the milestone display label in Penpot; generated application logic and dependency locks are unchanged.

## M6 packaged qualification

- Qualify the full reproducible plugin package from `m5-accepted` on self-hosted Penpot; retain the existing architecture and AETHER regression baseline. Document the exact installation, independent export, compatibility and audit evidence in the [M6 handoff](handoffs/M6-PACKAGED-QUALIFICATION.md).
- Keep technical acceptance separate from the [pending tool/scaffold grants and distribution notices](project/M6-LICENSING-DECISION.md).

## M5 hardening

- Keep IR v1 and bridge v2 compatible. Reject over-budget collections at the wire/IR boundary, revalidate image batches and portable archive tree paths at the exporter boundary, and preserve the existing bytes for valid exports.
- Run ZIP assembly in a local worker owned by the iframe's current job. Cancellation, stale selection and unmount invalidate publication; only a complete result from the current worker becomes a download.
- Record live dependency audits and notice inventory separately from legal permission to distribute Tessera or its scaffold. See the [M5 qualification](handoffs/M5-HARDENING.md) for the reproducible baseline and pending rights decision.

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

See the [M0 handoff](handoffs/M0-STAKEHOLDER-REVIEW.md) for qualification evidence and the [M0 acceptance record](handoffs/M0-ACCEPTANCE.md) for the authorized M1 scope.

Acceptance is scoped to discovery and architecture; no production export, broader visual fidelity or interaction replay has been qualified.

## M1 implementation decisions — accepted within the qualified scope

| Decision | Implemented boundary |
| --- | --- |
| **M1-01 — Explicit selection and permissions** | Accept only Penpot 2.20.0 and the exact active board-only selection; reject the root frame, mixed selection and overlapping boards. Build a workspace plugin with just `content:read`. Native evidence and hosted PNG reads require explicit opt-in. |
| **M1-02 — Ordered, portable IR** | Use a bounded JSON schema and graph validation in the Penpot host and React UI. Scope identities by file/page and retain the API child list and source index separately. Unsupported fields and relationships carry source-linked diagnostics. `@tessera/ir` has no Penpot or UI dependency. |
| **M1-03 — Bridge and job validity** | Validate host/UI messages and bind them to the configured origin and active selection/job. The iframe checks exact origin and parent Window; the host relies on Penpot's public routing plus payload validation. Use a sandbox-compatible cooperative cancellation job and reject stale scope or revision. |
| **M1-04 — Asset and native evidence** | The only verified asset path is a Penpot-hosted PNG fill through `ImageData.data()`. Validate dimensions, limits and SHA-256 and carry bytes separately from the IR. Native HTML, CSS, SVG and eligible font CSS are captured as bounded plain text. Redistribution rights remain unconfirmed. |

Evidence and open fidelity cases: [M1 stakeholder review](handoffs/M1-STAKEHOLDER-REVIEW.md). The [M1 acceptance record](handoffs/M1-ACCEPTANCE.md) authorizes M2.

## M2 implementation decisions — accepted within the qualified scope

| Decision | Implemented boundary |
| --- | --- |
| **M2-01 — Single fixed viewport** | Lower one selected board to a page and editable React layer functions. Emit measured pixel coordinates and a CSS Module, preserve basic paint and visibility, and report non-freeform layout or transforms as partial. Multiple selected boards are captured for inspection but block this export. |
| **M2-02 — Text and redistribution** | Add optional uniform single-line typography to IR v1 without invalidating M1 captures. Package only the exact verified OFL Source Sans Pro Regular and the exact source PNG swatch hash. Other image bytes are never put in the ZIP; report the missing paint. |
| **M2-03 — Preflight and deterministic ZIP** | Keep compilation pure and qualify bytes in the exporter. Use a pinned standalone template and lockfile, deterministic naming and ZIP order/time, and source-linked diagnostics. Block fatal findings and require an explicit acknowledgment for a partial capture before packaging it. Browser download is the only additional manifest permission. |
| **M2-04 — Independent visual check** | Compare the actual downloaded project in development and production modes to Penpot's own 1× board render. Verify pixel difference, geometry, loaded local assets and zero off-origin browser requests. |

The [M2 stakeholder review](handoffs/M2-STAKEHOLDER-REVIEW.md), [typography follow-up](handoffs/M2.1-TYPOGRAPHY-FIDELITY.md) and [acceptance record](handoffs/M2-ACCEPTANCE.md) record the evidence and scope. Only M3.1 is authorized.

## M3.1 implementation decisions — accepted within the qualified scope

| Decision | Implemented boundary |
| --- | --- |
| **M3.1-01 — Bounded raster read and export** | Capture opt-in original PNG/JPEG bytes through Penpot's public `ImageData.data()`, checking format, dimensions, structural integrity and byte limits. Validate transport digest and normalized browser decode; diagnose unusable images. Raw URLs do not enter compilation. |
| **M3.1-02 — Consent and deduplication** | The original authoring record stays `unconfirmed`. Preflight requires explicit ownership or redistribution attestation for each captured source digest. Normalize known non-rendering metadata, then deduplicate packaged bytes and name files by their packaged SHA-256 and verified extension. Changing consent invalidates the pending ZIP and partial-output acknowledgment. |
| **M3.1-03 — Geometry limit** | Preserve natural and proportionally scaled rectangular fills with full aspect and 100% fill opacity. Penpot does not expose general crop metadata; incompatible geometry is omitted with a source-linked warning. The browser gets local image resources with no Penpot connection. |

See the [M3.1 stakeholder review](handoffs/M3.1-ASSET-FIDELITY.md) and [acceptance record](handoffs/M3.1-ACCEPTANCE.md). Only M3.2 is now authorized.

## M3.2 implementation decisions — accepted within the qualified scope

| Decision | Implemented boundary |
| --- | --- |
| **M3.2-01 — Public range capture** | Use bounded UTF-16 range reads to recover styled runs and paragraph properties. Validate exact character partitions in optional IR v1 rich text. Diagnose unsupported transforms, directions, fills, missing styles and range limits. |
| **M3.2-02 — Editable browser flow** | Keep natural wrapping with React paragraphs, DOM runs and CSS Modules. The simple path retains M2.1. For richer WebGL text, apply observed numeric baseline geometry from the public shape export where recognized; no SVG or raster text ships. |
| **M3.2-03 — Licensed fonts** | Package checksum-verified catalog faces only, with their OFL notices. Other fonts fall back with a diagnostic. The licensed static Work Sans edition used for a custom matching family is disclosed. |

See the [M3.2 report](handoffs/M3.2-ADVANCED-TYPOGRAPHY.md) and [acceptance](handoffs/M3.2-ACCEPTANCE.md).

## M3.3 implementation decisions — accepted within the qualified scope

| Decision | Implemented boundary |
| --- | --- |
| **M3.3-01 — Typed paint and vector geometry** | Project gradient, stroke, effect and mask observations into additive IR v1 fields. Use an allowlisted grammar for public absolute path data. Emit editable JSX paths and SVG gradients from numbers and colors; no native markup or board image enters the app. |
| **M3.3-02 — Compositing and partial output** | Use CSS for qualified surface effects, leaf blends, simple rotation and a first opaque rounded rectangular mask. Diagnose out-of-scope combinations instead of guessing renderer geometry, resolving private state or flattening the design. |
| **M3.3-03 — Text edge coverage on dark boards** | For the existing measured, opaque, light single-line WebGL text path on an opaque dark board, overlay the same color at zero offset to approximate the observed glyph edge coverage in Chrome. Keep the layer box, baseline, font and authored color. Treat cross-browser raster parity as unqualified. |

See the [M3.3 qualification](handoffs/M3.3-ADVANCED-VISUAL-EFFECTS.md) and [acceptance record](handoffs/M3.3-ACCEPTANCE.md).

## M3.4 implementation decisions — accepted within the qualified scope

| Decision | Implemented boundary |
| --- | --- |
| **M3.4-01 — Capture by public identity** | Read effective `library.local.tokens`, library provenance, set order, active flags and named theme membership, plus `Shape.tokens` name-based bindings. Add `library:read` alongside content read and browser downloads. The production plugin does not activate themes or write token data. |
| **M3.4-02 — Resolve authored configurations** | Resolve the captured active sets first. Each alternate uses the named theme with the captured active themes from other groups. Later catalog sets take precedence. Resolve exact aliases with cycle/type/value checks and retain raw definitions and binding provenance in `tokens.json`. Preserve an unsupported binding's captured literal with a warning. |
| **M3.4-03 — Editable theme output** | Emit shared CSS custom properties and configuration overrides in `src/design-system/`. CSS variables retain alias chains on the same theme scope. A local preview selector switches authored configurations independently of Penpot. Unsupported values do not enter generated CSS. |

See the [M3.4 AUREL qualification](handoffs/M3.4-DESIGN-TOKENS-AND-THEMES.md) and [acceptance record](handoffs/M3.4-ACCEPTANCE.md) for evidence and limits.

## M3.5 implementation decisions — accepted within the qualified scope

| Decision | Implemented boundary |
| --- | --- |
| **M3.5-01 — Identity and derived comparison** | Use `(libraryId, definitionId)` and public main-instance and counterpart IDs. Follow the public counterpart chain only as far as necessary to establish membership in the main definition. Compare captured effective properties, with comparison provenance separate from the flags. Detached layers have no public former component identity. |
| **M3.5-02 — Reuse from ordered counterpart trees** | Repeated copies share JSX and CSS Modules only when ordered type and public counterpart topology agree. Emit typed props for differences while keeping existing token expressions and licensed asset resolution. A nested head remains an independent component call composed at its captured slot. Missing or ambiguous correspondence for repeated copies is diagnosed and retains resolved editable layers. |
| **M3.5-03 — Variant dispatch** | A family exports exact observed combinations as a TypeScript union of authored axis names and values. Separate variant definitions can have different authored structures. A single use can render a resolved variant projection without claiming layer-level comparison where the public API supplies none. Recursive or ambiguous families retain the resolved layer tree with findings. |

See the [FORMA qualification and regression evidence](handoffs/M3.5-COMPONENTS-AND-VARIANTS.md) and [acceptance record](handoffs/M3.5-ACCEPTANCE.md).

## M3.6 integration decisions — accepted within the qualified scope

| Decision | Implemented boundary |
| --- | --- |
| **M3.6-01 — Local raster contrast** | The existing qualified WebGL/Chrome light-ink adjustment uses a containing opaque ancestor when available; otherwise it retains the viewport behavior. Do not infer background from overlapping siblings or alter the geometry/threshold. Fresh FORMA measures the correction and retains the remaining text-region differences. |
| **M3.6-02 — Scoped override values and repeated projections** | Per-layer custom properties reset so absent override props cannot inherit another instance's style. Under an already-proven definition ID, missing child counterparts permit reuse only when the ordered normalized resolved projection is identical and known references do not disagree. No inferred override history or uncertain prop remapping. |
| **M3.6-03 — Scope of regression work** | Rerun FORMA as the affected accepted path, reuse fixed direct-layer controls, and exercise all combined features and both themes in a new VERTEX export. Preserve original downloads and audit a checksum-matched generated tree. |

See the [integrated qualification](handoffs/M3.6-INTEGRATED-QUALIFICATION.md) and [M3 closure](handoffs/M3.6-ACCEPTANCE.md).

## M4.1 native layout decisions — accepted within the qualified scope

| Decision | Implemented boundary |
| --- | --- |
| **M4.1-01 — Additive layout metadata** | Project bounded public `flow`, `flowItem`, cells, tracks and axis constraints in IR v1. Legacy captures without native metadata retain measured placement. Fall back with diagnostics if required direct-child metadata is unavailable or incompatible. |
| **M4.1-02 — Physical traversal and verified auto placement** | Preserve Penpot's stored traversal for normal/reverse flex directions while using the positive physical CSS axis. Emit native auto placement for a matching all-auto unspanned sequence; preserve observed placement for mixed or named cells with findings. No geometry- or name-derived classification. |
| **M4.1-03 — Component ports and adaptation** | Preserve ordered flow in reusable modules. Put flow placement at their call sites and keep varying rich text as an editable composition slot. Qualify natural same-board sizing, CSS spacing aliases and intrinsic reflow, without implementing responsive mapping or interactions. |

See the [ATLAS qualification](handoffs/M4.1-NATIVE-LAYOUT.md) and [acceptance](handoffs/M4.1-ACCEPTANCE.md).

## M4.2 responsive decisions — accepted within the qualified scope

| Decision | Implemented boundary |
| --- | --- |
| **M4.2-01 — Explicit viewport sources** | The plugin requires use of three distinct compatible boards and two increasing range starts. Mobile starts at zero, and each next start is exclusive for the preceding range. Source names and measurements establish neither intent nor a relationship. |
| **M4.2-02 — One document and native CSS** | Generate media ranges and select only the active authored composition with the same match queries. Keep app theme state, component modules, tokens and approved assets shared. Native CSS owns flow/size; no board scaling or interaction behavior. |
| **M4.2-03 — Resized reference evidence** | A real 1024 px Penpot Tablet resize qualifies the actual fill behavior; generic `cover` would introduce a new crop. Test scrollbar and breakpoint boundaries using the same browser tab. Reuse unchanged historical baselines and run fresh requested affected controls. |

See the [MONOGRAPH qualification](handoffs/M4.2-RESPONSIVE-LAYOUTS.md) and [acceptance](handoffs/M4.2-ACCEPTANCE.md).

## M4.3 routed export decisions — accepted within the qualified scope

| Decision | Implemented boundary |
| --- | --- |
| **M4.3-01 — Explicit logical routes** | Configure every page name, URL, landing page and viewport board in the plugin. Use the authored destination ID to resolve a path. Keep flow starts as evidence and diagnose non-mapped boards. |
| **M4.3-02 — Lightweight router** | The [pre-implementation decision](architecture/M4.3-ROUTER-DECISION.md) chooses exact paths, semantic navigation controls and the History API without a new dependency. Share one token/theme shell across the routed viewport compositions. |
| **M4.3-03 — Public behavior boundary** | Qualify Penpot 2.20.0 click, same-canvas destination board identity, external URLs and previous-screen. Preserve static layers and report ambiguous, unresolved or unsupported actions. Keep the production plugin read-only. |

See the [MERIDIAN qualification](handoffs/M4.3-NAVIGATION-AND-ROUTING.md) and [acceptance](handoffs/M4.3-ACCEPTANCE.md).

## M4.4 interaction decisions — accepted within the qualified scope

| Decision | Implemented boundary |
| --- | --- |
| **M4.4-01 — Explicit overlay semantics** | Choose selected overlay boards, names and modality in the installed plugin separately from authored scoped actions. Preserve placement, dim and outside behavior as separate fields. Confirm the base board for automatic alignment; diagnose the public custom-anchor discrepancy. |
| **M4.4-02 — One scoped portal stack** | Reuse shared React layers and theme custom properties. Keep one overlay stack per active route/viewport; use Escape, inert background, scroll lock and focus management as accessibility defaults. Close the stack on route or breakpoint changes. |
| **M4.4-03 — Qualify native matching** | Use actual Penpot viewer states at 100% without editor hints. Preserve uniform rich-text ink from an authored token and center with a CSS offset based on the source panel height. Compare unmasked native rasters and each overlay position. |

See the [pre-implementation overlay decision](architecture/M4.4-OVERLAY-DECISION.md) and [live VELORA qualification](handoffs/M4.4-INTERACTIONS-AND-OVERLAYS.md).

## M4.5 motion decisions — accepted within the qualified scope

| Decision | Qualified boundary |
| --- | --- |
| **M4.5-01 — Authored tracks** | Capture strict action-linked duration, easing, direction, way and offset in optional v1 metadata. Lower with Web Animations and no new dependency. Reproduce native staggered route dissolve and the observed numeric overlay opacity track. |
| **M4.5-02 — State ownership** | Route navigation commits once, leaving a temporary inert outgoing surface. Route changes, breakpoint transitions and dismissals release scoped players; global theme survives. Reduced motion keeps the final function and authored time trigger. |
| **M4.5-03 — Separate evidence** | Retain exact metadata, actual normalized frame samples, and separate unpaused timing. Use the fixed frame cadence and wall-clock gates to identify inconclusive native timing. A separate probe verifies board-only delay and a supplemental replay verifies its generated lifecycle. |

See the [pre-implementation motion decision](architecture/M4.5-MOTION-DECISION.md), [KINETIC qualification](handoffs/M4.5-ANIMATIONS-AND-TRANSITIONS.md) and [acceptance](handoffs/M4.5-ACCEPTANCE.md).

## M4.6 integration decisions

- The shared selection and IR limit is 19 boards, enough for five explicit viewport triplets and four overlay boards. Node, asset, payload and other limits retain their prior bounds.
- Use the existing synthetic AETHER design and preserve checksum-verified public Penpot references. Qualify against the actual installed-plugin ZIP and retain native timing uncertainty without substituting nominal animation metadata for observed timing.
- The three Dark Work board-export rasters were inconsistent with the public theme readback. Preserve them and use separately captured 100% viewer rasters for those states. Measure the represented mask source on its actual generated clip, including corner radii.
- Preserve measured automatic wrapping in fixed text boxes and use linear-light alpha projection for eligible WebGL ink. Place local image and font readiness ahead of the authored route animation clock. Keep the unchanged 1% pixel, 2 CSS px geometry and 50 ms timing/cadence gates; the [final qualification](handoffs/M4.6-INTEGRATED-QUALIFICATION.md#final-visual-and-motion-gates) records passed generated gates and inconclusive native elapsed timing.
