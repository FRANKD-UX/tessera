# Tessera design IR v1

**Status:** Logical wire contract with the M1 capture subset and M2 uniform typography extension. Based on [specification §§4–6](../ENGINEERING-SPEC.md) and constrained by the [observed Penpot surface](../discovery/M0-CAPABILITY-MATRIX.md). API objects must be projected explicitly; raw host state is not part of the IR.

## Envelope and identity

```ts
interface DesignIRv1 {
  schemaVersion: 1;
  sourceVersion: string; // Qualified Penpot build version, not Tessera version.
  boards: Board[];
  nodes: Node[];
  components: Component[];
  tokens: TokenLibrary;
  assets: Asset[];
  interactions: Interaction[];
  diagnostics: Diagnostic[];
}

type Observed<T> =
  | { state: 'value' | 'explicit-default' | 'source-default'; value: T }
  | { state: 'absent' }
  | { state: 'unavailable' | 'unsupported'; diagnosticId: string };
```

Required structural keys are always present. `absent` means the source genuinely has no value; null inside a known value is legal only where the relevant field defines it. `explicit-default` requires evidence the designer set it; `source-default` means the public API returned/resolved a default without authored provenance. `unavailable` covers permission/version/opaque metadata; `unsupported` means the feature is observed but Tessera cannot preserve it. Tessera fallbacks are compiler decisions, never authored values. Do not infer availability from truthiness (zero, empty string and `false` can be authored).

Use opaque source IDs scoped by kind and the source file/page or library as appropriate. Keep an authored order where meaningful. Node parent/child links use scoped IDs; exported filenames and digests are derived later. Do not infer IDs from display names, byte offsets or array loop indices. Keep explicit responsive board mappings as validated request data in the `boards` records; no guessed breakpoints.

## Records and invariants

| Record | Required meaning |
| --- | --- |
| Board | ID, root node, page ID, viewport size, optional explicit preview order and authored-to-export mapping. Only selected/approved target boards are routable. |
| Node | ID, type, parent and ordered children; visibility, local bounds and transform; layout, paint, text, asset and component fields when applicable. Unrecognized shape types retain identity plus a diagnostic. |
| Geometry/layout | CSS pixels for lengths, explicit local coordinate frame and transform origin; typed 2D affine matrix when observed/derivable. Keep authored flex/grid intent, sizing, padding/gaps, track definitions, placement, margins, constraints and explicit positioning distinct from measured bounds. Do not double-apply translation by combining measured bounds and matrix. |
| Paint/text | Ordered fills/strokes/effects, opacity, clipping/masks and gradient stops with units. Text stores original string plus ordered half-open UTF-16 ranges, paragraph properties, font identity and style fields; preserve whitespace and distinguish generated test fonts from authored fonts. Reject split surrogate boundaries and overlapping ranges or retain source text with a diagnostic when ranges are unavailable. |
| Component | Definition/instance relation and owning library; variant family, named axes and authored values where available. Instance references include overrides identified by definition-node ID and property path, with the resolved visual subtree retained. If no direct override map is exposed, compare only where correspondence and property semantics are proven; do not infer missing identity from similar names. |
| Token library | Qualified source token identity, set identity and order, type, authored literal or source expression/reference, theme groups, ordered set activation and observed property bindings. Preserve both authored reference and resolved literal where available. Resolve against explicit active context, detect cycles and disallow unresolved silent substitution. |
| Asset | ID, kind, MIME, size and digest once resolved; bounded byte store keyed separately from JSON. Node uses carry crop/fit and SVG viewport semantics as applicable. Keep entitlement/redistribution outcome as a structured field. No session cookies, remote resolver credentials or arbitrary external URLs in generated output. |
| Interaction | Source node and ordered action; discriminated trigger/action types with observed destination or anchor, overlay placement/behavior, and motion kind/direction/duration/delay/easing as applicable. Preserve a recognized source kind even when an action cannot be lowered. An unreachable or excluded target receives a diagnostic with resolution guidance. |
| Diagnostic | Stable code and ID, severity (`info`, `warning`, `fatal`), source IDs, property path, reason, suggested resolution and whether fidelity is lost. Use stable ordering independent of promise completion; never include unrestricted raw inputs in diagnostics. |

Normalize numeric units with no rounding before emission except explicitly documented rendering precision. Preserve source string values separately when conversion would be lossy. Each field family has an allowlisted discriminator and unit; unknown values should be captured only as safe bounded metadata for diagnosis.

Keep full native HTML/CSS/SVG/font strings in a separate, bounded capture record keyed by board ID, generator/options, renderer and host version. They are not trusted IR fields. If qualification supports reusing a native value, parse it in the capture/normalization boundary, tie it to an unambiguous source ID and validate the resulting typed value before placing it in the IR. Native asset bytes enter the asset store through the same validation as other bytes. Record intentional use of native-derived values so failures can be traced to the relevant generator and version.

## Validation and evolution

1. Validate transport kind/version, byte/count/depth limits before traversal, then validate types, discriminators, finite numbers and unit/range rules.
2. Enforce unique IDs, root/parent agreement, ordering, valid references and acyclic node and component containment. Resolve aliases in their effective theme/set context; detect cycles. Prototype navigation cycles are legal; guard against self-triggering timers/effects at runtime rather than banning authored back navigation.
3. Distinguish broken IR references (fatal validation) from explicitly unavailable authoring data (diagnose, allow only documented partial output). Require valid byte references, bounded lengths and digests before emitting paths. Freeze or copy inputs so async jobs cannot mutate validated data.
4. Keep host capability version distinct from IR schema and emitter/template versions. Reject unknown major schemas with an actionable error; use explicit migrations and fixtures if previous stored captures become a supported input. Exclude time, device paths and credentials from the stable export contract.

## M1 wire subset

[`packages/ir/src/index.ts`](../../packages/ir/src/index.ts) is the executable schema and graph validator. The envelope adds `source` with opaque file/page IDs. IDs are namespaced by kind and scope; board roots sort by scoped ID, while descendants follow the host's `.children` order and also retain the separately observed `parentIndex`. An explicitly selected nested board becomes an IR root; selecting it together with an ancestor is rejected. Page-space bounds and parent-position getters are represented separately from rotation/flips and the unavailable raw matrix.

M1 implements basic solid and PNG fill slots, visible/opacity values, corner radii and board clipping, a limited flex snapshot, and basic text characters/family. Sections reserved for component definitions and interactions are empty in M1; the adapter reports source-linked notices for observed instances and actions. A linked diagnostic marks the unread token catalog, and observed token bindings are diagnosed. Native evidence and binary assets are outside the JSON. The byte store accepts opt-in PNG fills from the public host accessor, checked against the header size and SHA-256, with redistribution rights unconfirmed. `name`, text and native snippets are treated as data and displayed as text.

Capture limits: 16 selected boards, 500 nodes, 64 levels, 32 fills per node, 4 Mi code units of serialized IR, 64 Ki code units per native sample and 512 Ki total, 16 PNGs at up to 2 MiB each and 8 MiB total. PNG header dimensions are limited to 16,384 per side. These limits bound accepted payloads; the public byte accessor may allocate the original before Tessera can reject it. The [M1 handoff](../handoffs/M1-STAKEHOLDER-REVIEW.md) records what the live host actually returned.

## M2 additive wire extension

`text.value.typography` is optional on v1 to preserve earlier captures. When uniform simple text is observed, the adapter captures `fontId`, numeric CSS pixel `fontSize`/`letterSpacing`, a numeric `fontWeight`, `fontStyle`, unitless `lineHeight` and alignment. Incomplete or complex cases retain characters and carry a linked diagnostic. The M2 emitter qualifies only plain single-line text using the verified bundled regular face; M1 snapshots without the extension remain valid and get an explicit export fallback.

The captured asset `rights: 'unconfirmed'` remains intact. Redistribution approval is separate from design observations: the exporter rechecks the exact qualified byte digest and writes a notice into the archive. Source IDs map to generated files via `export-manifest.json`; source-linked capture and lowering diagnostics travel together in `export-diagnostics.json`.

## M2.1 baseline metadata

`sourceRenderer` and `text.value.layoutBounds` are additive and optional on IR v1. The adapter records the active renderer from the public file features and copies Penpot's public `Text.textBounds` position-data bounds when the simple text style was captured. These bounds are distinct from the editable layer's geometry and are used to verify a single laid-out line, not to replace the layer box. For untransformed Penpot 2.20.0 WebGL text in the qualified bundled regular face, the compiler derives a baseline from font metrics and authored line height. Legacy IR keeps browser positioning; an unverified WebGL line uses the same fallback and receives a diagnostic. See the [typography fidelity report](../handoffs/M2.1-TYPOGRAPHY-FIDELITY.md).

## M3.1 asset additions

IR v1 retains legacy PNG records and also accepts `image/jpeg` and an optional `displayName` for image review. The adapter records the original bytes' digest, format, intrinsic dimensions and `rights: 'unconfirmed'`. The iframe message protocol is v2: the opt-in capture flag is now `options.images`. The UI validates attachments and browser-decodes normalized candidates before preflight. An asset that fails decode remains in the captured graph so affected fills receive missing-byte diagnostics rather than being silently removed.

Export decisions are separate from IR observations. Each original digest needs explicit ownership or redistribution attestation. The packaged filename is derived from the normalized bytes, not the authored name or source ID. The manifest records packaged digests, original source IDs and digests, user attestations and whether known non-rendering metadata was removed. Generic crop metadata stays unavailable and aspect-mismatched or otherwise unsupported placements are diagnosed. See the [asset fidelity report](../handoffs/M3.1-ASSET-FIDELITY.md).

## M3.2 rich text additions

`text.value.rich` is optional on IR v1. It records grow mode, vertical alignment and paragraph alignment. Paragraph and run offsets are gapless UTF-16 ranges into the original character string, excluding the authored paragraph separators. Runs capture linked font identity, size, weight, style, line height, letter spacing, solid color/opacity and supported decorations. The IR validator rejects gaps, overlaps, missing text and split surrogate pairs. Existing M2.1 simple text stays on its previous metric path.

Where a bounded public per-shape WebGL SVG export confirms the visible text, optional numeric `lineBaselines` record actual measured positions. The SVG never enters the generated project. The compiler emits paragraph flow and CSS Modules; a generated React helper aligns the browser's first baseline to the measured source baseline while allowing browser wrapping. It uses an observed common line advance when available and diagnoses variability or missing layout evidence. Font packaging is limited to licensed catalog faces. See the [M3.2 typography report](../handoffs/M3.2-ADVANCED-TYPOGRAPHY.md).

## M3.3 visual effect additions

IR v1 gains a gradient fill variant (normalized endpoint coordinates, radial width, ordered stops and separate fill opacity), and optional `paint.strokes`, `shadows`, `blur`, `backgroundBlur`, `blend` and `mask` observations. Omitted effect fields remain valid for older captures. Unsupported slots carry a linked diagnostic; hidden and inert effects do not generate paint. `geometry.localSize` records the unrotated public width and height, separately from `pageBounds`. `geometry.pathData` accepts bounded absolute move, line, cubic and close commands only. Tessera emits its own JSX and CSS; no raw native markup enters the IR or the ZIP. See [M3.3 qualification and limits](../handoffs/M3.3-ADVANCED-VISUAL-EFFECTS.md).

## M3.4 design system additions

`tokens.catalog` additionally accepts a bounded object with source library ID (when available), ordered token sets, token IDs/names/types and authored values, and named themes with group, active flag and set IDs. Legacy empty and unavailable observations remain valid. A node's optional `tokenBindings` records the public property/name pairs; no binding is inferred from the effective literal. The graph validator checks theme set references and scoped diagnostic IDs. The compiler resolves aliases separately for captured and alternate authored contexts and emits a JSON manifest containing raw definitions, effective values, authored property bindings and CSS mappings. Alternate configurations are reconstructed from declared membership and global set order, without mutating Penpot or treating its active-only resolution getter as an arbitrary-theme API.

## M3.5 component identity and comparisons

`components` accepts records for public `(libraryId, definitionId)` pairs referenced by the selected tree. Each record carries the main shape identity, authored path and name, and optional variant-set identity and an ordered axis/value tuple. The node's existing `component` observation points to a definition; optional `componentPart` separates a component head, main-instance status, a proven public counterpart and its comparison provenance. `derived` records compare effective properties against a reachable layer of the main definition. They do not represent Penpot's authored override metadata or distinguish overridden-to-the-same-value. `unavailable` means the public counterpart could not be proven. Detached shapes have no public former component relation and retain their ordinary editable layer projection.

The compiler shares a component body only after checking ordered counterpart correspondence for repeated copies. Nested heads are composed as independently generated components when qualified. Different observed variant tuples select definition-specific implementations under one typed family export. Geometry placement, supported text/color/visibility and image differences become props of the shared component; existing token references and image redistribution rules still apply. Cyclic, ambiguous or unrepresentable projections use resolved editable layers and source-linked findings.

## M4.1 native layout additions

IR v1 adds optional `flow`, `flowItem` and `constraints` fields. `flow` describes a public flex or grid container (direction, sizing, alignments, independent edges, gaps and bounded typed tracks). `flowItem` describes the direct child's sizing, margins, min/max, stack order, absolute flag and optional observed grid cell and span. `constraints` records the public freeform axis values. Earlier captures without these fields retain their measured CSS and still pass v1 validation. Captured coordinates remain available both for absolute children and for diagnostics or fallback when public flow metadata is incomplete.

CSS generation preserves Penpot's physical flow by traversing stored flex children backward for normal directions and forward for reverse directions, then emitting an unflipped CSS axis. An incomplete child or invalid grid cell outside its tracks prevents native flow for that container. CSS automatic placement is used only for an all-auto unspanned grid whose traversal reproduces the public cell indices; mixed arrangements retain their observed cells with findings. Component emission retains the native ordered child list, passes placement values separately and uses an editable rich leaf slot when a nested description varies.

## M4.2 explicit viewport mapping

IR v1 optionally adds `responsive`: exactly three records in semantic order (`mobile`, `tablet`, `desktop`), each with a distinct captured `boardId` and integer `minWidth`. The first starts at zero; the next start is the prior range's exclusive upper boundary. Selected IDs, flow compatibility, reference widths and range order are checked before emission. Mapping is authored in the plugin preflight and is not inferred from Penpot names or dimensions. Earlier single-board and unmapped captures retain their prior contracts.

The compiler assembles one app with a shared layer/component registry, assets, fonts, and token theme state. Exact CSS media ranges scope each authored viewport composition. A subscription to those same queries selects the one mounted composition where the source trees differ; CSS alone owns all sizing and layout. Cross-board component reuse still requires public library/definition identity and the existing counterpart or resolved-projection checks. A responsive root expands to the available inline size; no entire-board scaling or generated prototype action is used.

## M4.3 routed pages and authored actions

`routes` is an optional v1 export configuration: logical names, distinct safe absolute paths, a named landing path, and three validated viewport board IDs/ranges per page. It covers each selected board exactly once. It cannot coexist with the previous single-page `responsive` mapping. The previous single-board and single-responsive contracts remain valid without `routes`.

`interactions` now accepts a bounded array of public click actions keyed to scoped **source** node identities: `navigate` with an authored destination **board** ID, `back`, or credential-free `external` HTTP(S). An observed destination outside the selected scope is retained as evidence and diagnosed at resolution; it is not fabricated or linked by name. Optional `flows` retain starting board IDs as information, not implicit landing routes. Cross-Penpot-page destination writes and a separate tap trigger were rejected by the live 2.20.0 probe. Unsupported triggers/actions and incomplete data are explicit findings; routed links resolve only through the chosen page map. The original schema's empty interaction array is still valid.

A routed project emits one global theme shell, shared layer/component files and a small generated History API router. The router selects a logical page, then media-query composition selects its one mounted authored viewport. Page/viewport switches may remount local component state; global theme and route continuity are the qualified guarantees. See the [router decision](M4.3-ROUTER-DECISION.md) for hosting and dependency scope.

## M4.4 overlay extension

Optional `overlayActions` preserve source node IDs, observed triggers and action kinds, authored target board IDs, the placement enum, bounded manual coordinates, a scoped public anchor ID when present, and separately observed dimming and outside-dismiss flags. `overlays` is separate export configuration: live selected target board IDs, accessible names, modality, and explicit confirmation that applicable automatic positions align to the base board. Design metadata and export-time accessibility decisions remain distinguishable. Page/viewport assignments cover the selected set excluding explicitly designated overlays.

The generated overlay stack lives inside the active page/viewport scope. Background blocking and focus containment are modal behavior; Escape and focus restoration are accessibility defaults. The source data does not infer roles, inheritance or custom placement. The same shared layer emitter renders editable overlay source boards, with no changes to captures that omit both fields. See the [M4.4 overlay decision](M4.4-OVERLAY-DECISION.md).

## M4.5 motion extension

Click navigation and overlay action records optionally carry `animation`: `dissolve`, `slide`, or `push`, exact duration and named easing, and type-specific direction, way and offset effect. An eligible route-root `navigate` can additionally carry the actual public `after-delay` milliseconds as `delay`. A missing delay continues to mean a click. The overlay validator retains source animation metadata even when an action combination is unsupported; the resolver reports the limitation and keeps the legal interaction. These fields are omitted in earlier captures and their original contracts continue to validate.

The generated player operates on editable board and panel nodes. It separates real route state and accessible content from the outgoing surface, releases players at completion or scope cancellation, and honors live reduced-motion preference changes. See the [motion decision](M4.5-MOTION-DECISION.md) for the runtime and comparison contract.
