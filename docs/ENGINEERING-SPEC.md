# Tessera — Engineering Specification v1.0

# 1. Product contract

Status: implementation specification; feasibility gates pending. Owner: Frank. Target: independent Penpot plugin, not an ADA feature.
North Star: what the designer creates in Penpot is what runs in the browser. Preserve authored appearance and supported behavior; never redesign or silently discard features.
Select one or more boards, review export diagnostics, export ZIP, extract, run npm install and npm run dev from the project root, open the displayed localhost URL. The result must be editable React source, not a screenshot or flattened SVG of the whole screen. No Penpot connection or AI inference at runtime. npm installation may require network access.
Scope: visual frontend, authored prototype navigation, interactions and transitions where representable. Exclude backend, authentication, business logic, AI design generation, ADA integration, Next.js and deployment automation.

# 2. Technology and architecture

Use TypeScript strict mode, React, Vite, CSS Modules and CSS custom properties, Node LTS for tooling, npm workspaces, Vitest, Playwright, and a browser-compatible ZIP library. Pin compatible versions and commit lockfiles. No separate Node server, database or Foundry runtime dependency. Foundry agents are implementation tools only.
Pipeline: Penpot plugin API → read-only adapter → versioned intermediate representation (IR) → validation and capability diagnostics → React/CSS/asset emitters → ZIP → independent Vite app.
Investigate native Penpot code generation before duplicating it. Prefer documented APIs; reuse upstream implementation only after checking compatibility, license and maintenance implications. Do not fork Penpot or depend on private endpoints without owner approval.
Repository: apps/plugin (manifest, host adapter, UI, message contracts); packages/ir (schema and validation); packages/compiler (layout, style, component, interaction emitters); packages/exporter (assets, templates, ZIP); fixtures (synthetic Penpot boards and expected output); tests/e2e; docs (capability matrix, decisions, acceptance evidence).
Plugin host reads design; UI handles selection, progress, diagnostics and download. Validate all messages. Keep compiler pure and independent of Penpot and browser APIs; inject asset resolution and packaging adapters.

# 3. Capability discovery (mandatory M0)

Use the actual installed self-hosted Penpot version. Record version, official API references, manifest permissions, native HTML/CSS generation accessibility, token and component metadata, asset byte retrieval, prototype interaction/animation metadata and download mechanism. Build tiny live probes for each. Classify every capability as native reuse, deterministic translation, partial, inaccessible or unsupported. Record license obligations and alternatives. Do not assume Inspect mode functionality is exposed to plugins.
Reference starting points: https://help.penpot.app/ and https://github.com/penpot/penpot . Exact API signatures must be verified against the installed version. Stop and seek a scope decision if a core feature requires private APIs, a fork or cannot be faithfully represented.

# 4. Functional requirements

FR-01: Read selected boards and descendants, preserving hierarchy, order, visibility, transforms, stable IDs and component relationships. Never modify source designs.
FR-02: Preserve text content, runs, font family/weight/size, line height, letter spacing, alignment and wrapping. Package fonts only where available and redistribution is permitted; warn about missing fonts.
FR-03: Preserve fills, gradients, strokes, opacity, borders, radii, shadows, clipping, masks and supported blend modes. Export vectors as safe SVG assets or JSX where appropriate; never rasterize the entire board.
FR-04: Translate authored flex/grid, gaps, padding, alignment, sizing and constraints into CSS. Use absolute positioning only for intentionally positioned elements or documented fallback. Do not invent breakpoints; support explicit board mappings and authored constraints.
FR-05: Preserve tokens, aliases, sets/themes and overrides where accessible. Resolve references with cycle detection; emit CSS variables and a token manifest. Warn on unresolved references.
FR-06: Generate reusable components from Penpot definitions and instances, retaining variants and instance overrides. Use typed props where justified; avoid duplicate components and unstable names.
FR-07: Package images and vectors locally, deduplicate by content, preserve aspect/crop, and report missing assets. Do not fetch arbitrary external URLs without explicit authorization.
FR-08: Translate supported prototype triggers, navigation, overlays, state changes and transitions. Preserve authored duration, delay, easing, direction and target where exposed. Use CSS transitions/keyframes and React state where sufficient; add a motion dependency only with justification. Respect reduced-motion preferences. No invented interactions.
FR-09: Multiple boards must be accessible through authored navigation or an explicitly labeled preview index. Do not invent application routes or business behavior.
FR-10: Provide preflight diagnostics with source IDs, severity, reason and suggested resolution. Fatal errors block export; warnings require explicit acknowledgment for a partial export. Mark partial output clearly.
FR-11: Export a standalone ZIP with source, assets, README, manifest and diagnostics. Support cancellation and meaningful progress; no half-written successful downloads.
FR-12: Generate semantic HTML where identifiable from explicit metadata or safe structural rules; report uncertain semantics and accessibility gaps rather than inventing labels or actions.

# 5. Intermediate representation and export contract

IR v1 contains schemaVersion, sourceVersion, boards, nodes, components, tokens, assets, interactions and diagnostics. Nodes carry stable source ID, type, parent/children, bounds, transform, layout, style, text, asset references and component reference. Interactions carry source, trigger, action, target, duration, delay and easing where present. Distinguish missing, unsupported and explicit defaults. Validate references and reject cycles where invalid.
Emit stable filenames and ordering, safe identifiers, escaped JSX/CSS and relative paths. Same input and settings must yield identical normalized file contents. No timestamps or random IDs in generated source.
ZIP root: package.json, package-lock.json (generated from validated template), index.html, vite.config.ts, tsconfig.json, README.md, src/main.tsx, src/App.tsx, src/pages/, src/components/, src/styles/, src/assets/, export-manifest.json, export-diagnostics.json. Include only required dependencies; scripts dev, build and preview. Manifest maps source IDs to output files and records versions, supported features and warnings.
User workflow: unzip; cd project root; npm install; npm run dev. Also npm run build must succeed. Production bundle must run without Penpot or Foundry. Never overwrite an existing codebase; re-export creates a new artifact. Round-trip synchronization is out of scope.

# 6. Security and reliability

Least-privilege read-only permissions; no source mutation, telemetry, external inference, secrets or remote upload. Validate plugin message origin/shape according to documented host protocol. Treat design text, names, SVG and URLs as untrusted. Prevent script injection, unsafe SVG content, path traversal, filename collisions, arbitrary imports and ZIP abuse. Use bounded traversal, asset sizes and cancellation; document limits after measuring real fixtures. Audit dependencies and licenses; no unresolved exploitable high/critical findings without owner disposition. Do not send private designs to Foundry for normal exports.

# 7. Milestones and acceptance gates

M0 — Discovery and architecture (2–4 hours): live capability probes, versioned matrix, license review, ADRs, fixture plan. Gate: owner reviews any inaccessible core features.
M1 — Plugin and IR (4–8 hours): installable local plugin, selection, read-only extraction, schema validation, fixture snapshots. Gate: real board extracted with stable hierarchy and diagnostics.
M2 — Runnable vertical slice (4–8 hours): simple board to React/CSS ZIP. Gate: clean extraction, npm install, npm run dev, npm run build, browser screenshot matches reference.
M3 — Design fidelity (8–16 hours): typography, vectors, images, effects, tokens, components and overrides. Gate: fixtures pass visual and structural tests; no silent omissions.
M4 — Layout and behavior (8–16 hours): flex/grid, explicit responsive mappings, supported navigation, overlays and motion. Gate: desktop/tablet/mobile and interaction tests; verify duration/easing and final states where supported.
M5 — Hardening (4–8 hours): deterministic output, malformed input, cancellation, injection, asset limits, dependency and license checks. Gate: automated tests and documented failures.
M6 — Qualification (4–8 hours): packaged plugin tested on actual self-hosted Penpot, independent clean export and representative premium website. Gate: evidence bundle and owner acceptance.
Planning estimate: 34–68 engineering hours, roughly 3–7 days with agents depending on parallelism and API access; not a guaranteed delivery date. M2 is the first usable proof, not the final release.

# 8. Test and release contract

Use synthetic fixtures covering landing page, dashboard, nested components, token aliases/themes, text runs, gradients, masks, image crop, flex/grid, explicit mobile/desktop boards, navigation, overlay and animated transition. Include unsupported and malicious input fixtures.
Capture Penpot reference at known board dimensions and browser output at the same viewport, device pixel ratio and fonts. Wait for fonts/assets and stable state. Proposed initial gate: at most 1% differing pixels using a documented per-pixel threshold of 0.1; key geometry within 2 CSS pixels. Compare each supported fixture separately. Document antialiasing differences; never mask meaningful defects. Owner approves threshold changes. Test motion at initial/final states and sampled intermediate states with controlled timing; proposed duration tolerance ±50 ms. Test responsive behavior only where authored.
Unit: schema, token resolution, layout mapping, escaping, deterministic naming. Integration: actual plugin extraction and asset resolution. E2E: clean ZIP install/build, browser render, interactions, offline runtime after dependencies installed. Verify no unexpected external requests. Run lint, typecheck, unit/integration/E2E, build and dependency audit.
Release evidence: exact commit, environment versions, commands and exit codes, fixture inputs, screenshots and diffs, interaction recordings or traces, diagnostics, ZIP checksum, capability matrix and unresolved limitations. No passing claim based solely on mocks or screenshots. Owner must approve visual qualification.

# 9. Agent execution protocol

Start at M0 only. Lead agent owns architecture and contracts; parallel workers may handle isolated adapter, compiler or test tasks after contracts are frozen. Independent reviewer checks evidence and regressions. No overlapping edits to shared contracts without coordination. Use small commits and milestone branches/tags; maintain docs/STATUS.md and docs/DECISIONS.md. Each handoff states scope, changed files, commands, results, blockers and next step.
Do not expand scope, purchase services, deploy publicly, fork Penpot, use private APIs or alter user designs without approval. Continue independent authorized work when blocked; escalate material architectural choices. Do not fabricate API support or test evidence. Track Foundry usage and obtain a budget cap before paid execution; no budget is authorized by this document.
Definition of done: all mandatory supported features pass actual packaged verification; unsupported features are disclosed and explicitly dispositioned; exported project runs independently and visually matches the approved design; owner accepts. A partial export is not a full release.
Initial agent instruction: Read this specification, inspect the local environment and installed Penpot version, execute M0 capability probes, produce the capability matrix and architecture decisions, then present evidence and blockers before implementing M1. Do not start by generating a generic website or modifying ADA.
