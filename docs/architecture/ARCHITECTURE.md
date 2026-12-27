# Tessera compiler architecture

**Status:** M6 has been accepted; Tessera 0.1.0 implements the pipeline below for the [qualified static, responsive and routed subset](../release/SUPPORT.md). The [engineering specification](../ENGINEERING-SPEC.md) defines the acceptance criteria. The [M6 handoff](../handoffs/M6-PACKAGED-QUALIFICATION.md) records the qualified browser and host.

```text
Penpot public plugin API (host)  → bounded capture and normalization
                               → versioned messages → plugin UI
                               → validated IR + native evidence + in-memory assets
                               → pure compiler → file plan
                               → exporter → preflight → local ZIP worker → download
                                                       ↓
                                               standalone Vite app
```

## Boundary and ownership

| Location | Responsibility |
| --- | --- |
| `apps/plugin` | Manifest, Penpot-only adapter, selection, user-supplied board mappings and rights confirmations, progress, cancellation, preflight and browser download. Use documented calls against a qualified Penpot version. |
| `packages/ir` | Strict wire types, runtime validation and version dispatch. Plain structured data; no host proxies, DOM, transport credentials or service URLs. See [IR](INTERMEDIATE-REPRESENTATION.md). |
| `packages/compiler` | Pure data-to-file-plan transform: layout, style, text, reusable components, tokens and prototype state. Pass already-resolved asset IDs and options in; return planned relative paths, bytes/text and diagnostics. No network, clock or global mutable options. |
| `packages/exporter` | Constrained byte resolution via injected adapters, content deduplication, versioned Vite template and lockfile, ZIP and manifest. Keep browser APIs in adapters; do not install dependencies from the plugin. |
| `fixtures`, `tests/e2e` | Synthetic Penpot designs, normalized captures and goldens; live adapter, independent export and visual checks. |

Use strict TypeScript, npm workspaces, React, Vite, CSS Modules and CSS custom properties as specified. Use Node LTS, Vitest and Playwright for tooling. Pin the exact Node major, dependencies and ZIP implementation after browser packaging qualification. The Vite template includes matching package and lock files and the `dev`, `build`, `preview` scripts. The exported app carries local assets and has no connection to the plugin, Penpot or an inference service.

## Capture, compile and package

1. Select boards and explicit viewport mappings in the UI. Bind capture to a specific file/page, snapshot selected IDs and copy host properties to plain records in bounded traversal. Exclude the page root by ID: the live 2.20.0 probe saw it among the `board` results. Preserve authored tree and child order and emit each node once per rendered instance. Guard against page/file switches and detect changes where observable during asynchronous reads; restart on stale capture. A host snapshot transaction is not assumed.
2. Request minimum read scopes verified against the version. Validate message envelopes (`version`, `kind`, job ID, payload) and payload size in each direction using the documented transport. Do not treat a wildcard transport target as sender authentication; use source/origin checks where available and bind the channel to the current job. Ignore late replies after cancellation or supersession. Qualify transfer of binary payloads before selecting chunk limits.
3. Resolve referenced public assets to bytes inside capture/packaging adapters. Require an authorized source and redistributable rights; reject arbitrary hosts, protocol changes and cross-origin redirects. Allow structural SVG only within a deliberate subset: parse, validate elements, attributes and references, reject executable content and network dependencies. Never inline raw native HTML or CSS. Resolve stable asset paths by content digest and validated MIME; preserve crop and sizing separate from bytes.
4. Validate the IR before lowering it. Lower flex and grid to CSS where behavior matches; preserve explicit absolute children and evaluate constraint mappings at declared viewports. If an exact authored rule is unavailable, surface that limitation before emitting a styled approximation. Resolve component identity, variants and override paths only from evidence; where identity cannot be read, an acknowledged local instance snapshot can retain visual content while recording loss of reuse. Compile tokens into scoped custom properties; resolve aliases by theme/set precedence with invalid references diagnosed. An observed literal is usable without claiming its missing token linkage was preserved.
5. Lower prototype behavior through an explicit supported action/trigger table and generated React state. Use the selected board IDs plus explicitly supplied mappings; emit a labeled preview index where needed. Preserve authored overlay/state/transition behavior only when covered by the mapping and fixtures; constrain external URLs and respect reduced motion. Never infer what an unknown target or motion is intended to do.
6. Validate the complete output plan before download. Fatal diagnostics block export. Warnings that alter fidelity require explicit acknowledgment on the same capture and settings; mark the artifact partial in both UI and ZIP. Deduplicate supported warnings with stable source references; never drop the only record of a lost feature. Finish the archive before exposing its download, and revoke object URLs when safe. Cancellation or write failures do not produce a successful artifact.

## Determinism and safety

- Preserve ordered source arrays (children, paint stack, action order, token precedence). Sort keyed collections and paths with a locale-independent comparison. Derive names from sanitized labels plus stable collision handling keyed by scoped IDs. Use stable serialization, UTF-8/LF, normalized numbers and relative paths. Reject filename collisions on case-insensitive filesystems and paths outside the ZIP root.
- Keep source names and text in escaped data positions; generate JSX/CSS from controlled typed values with no arbitrary user imports, raw style injection or executable markup. Validate asset size, node count, depth and aggregate archive size. Set limits after fixture measurements; report a source-linked diagnostic when exceeded.
- No timestamps or random IDs in generated file contents. Compare normalized path/byte maps for repeatability; use fixed ZIP metadata if supported and test archive checksums separately. Keep export provenance relevant to fidelity (source/tool/schema versions and IDs), excluding identities, auth data and remote access URLs.

## Reuse and scope decisions

Use native HTML, CSS, SVG and font-face APIs alongside structured data. The host adapter captures their outputs as optional, versioned evidence; start by rendering a native comparison baseline. Admit particular native values into the emitted result only after parsing, source-ID association, validation, offline asset resolution, license review and fixture parity. Keep structured metadata authoritative for reusable React components, authored layout, tokens, text and interactions. Prefer safe, isolated native SVG bytes for eligible vectors and use native font CSS to identify needed faces when policy permits its requests; CSS URLs alone supply neither redistributable bytes nor rights. The [engine audit](../discovery/M0-PENPOT-ENGINE-AUDIT.md) explains why the public output is more practical to reuse than the renderer or private Inspect pipeline. Private API or fork requirements trigger a scope decision under specification §3. Keep the [visual strategy](../testing/VISUAL-FIDELITY-STRATEGY.md) checks as admission gates for every mapping.

### M1 implemented boundary

Penpot calls stay in `apps/plugin/src/host/`; the shipped host accepts only version 2.20.0 and only the explicit current selection. The Vite build ships a host IIFE and a separate React iframe. The iframe verifies the parent Window and exact configured origin. On the host, Penpot's public `onMessage` supplies only the message body after host-side iframe routing. Tessera validates the version, kind, scope, IDs and active job. The ordered IR is serialized and validated in both runtimes; native text and validated PNG bytes travel alongside it as separate bounded payloads.

The host rechecks selection, page/file IDs and public file revision; subscribed shape changes cancel a job. This is a conservative consistency check, not a transactional snapshot. Cancellation prevents a result; it cannot stop an already-started non-abortable Penpot image or synchronous native-generator call. Native font CSS is requested only for boards with no text or the verified bundled family, and is never injected. The capture manifest needs only `content:read`; library catalog reads and downloads are outside this milestone.

### M2 implemented vertical slice

`@tessera/compiler` accepts validated IR and qualified local image references only. Its output is editable page and layer TSX, CSS Modules and a source map. A single freeform board uses its authored pixel viewport. Unsupported paint/layout/transform cases have source-linked diagnostics. The compiler never reads native snippets or flattens a board.

`@tessera/exporter` verifies image and font bytes, applies the versioned Vite template and its lockfile, checks file paths, and produces an in-memory ZIP with ordered entries and fixed timestamps. The iframe requires acknowledgment of partial findings for the selected snapshot and exposes a download link only after packaging succeeds. The M2 manifest adds `allow:downloads` and keeps design access read-only. Packaging cancellation can discard a queued build or its link; the bounded synchronous ZIP step cannot be preempted once it starts.

### Current packaging boundary

Since M5 the bounded ZIP build runs in a dedicated worker, which can be stopped without publishing a partial ZIP. The current manifest requests `content:read`, `library:read` and `allow:downloads`. A fresh archive includes the [scoped MIT notices](../../LICENSING.md) and any applicable asset notices, with no change to design ownership or runnable project dependencies.
