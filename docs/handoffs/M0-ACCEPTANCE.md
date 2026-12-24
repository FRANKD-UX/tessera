# M0 acceptance and M1 authorization

**Recorded:** 2026-12-24 · **Maintainer:** Frank · **Reviewed baseline:** `6fcbe577eb65f0890d05708ab266231dec5feecd`

## Disposition

M0 is accepted as discovery and architecture, not as proof of full production export fidelity. The maintainer authorized proceeding to M1 following the independent stakeholder review.

Independent readback verified both committed 320×180 PNG pairs: the simple native sample had 0/57,600 differing RGBA pixels; the flex/media sample had 16,256/57,600 (28.22%). Pinned upstream source corroborated the public generation API, redundant descendant emission risk, and overlay anchor field discrepancy. The raw private probe ZIPs and JSON were not independently replayed. The original [M0 handoff](M0-STAKEHOLDER-REVIEW.md) retains the observed runtime findings and limitations.

## Accepted decisions

- Penpot 2.20.0 is the first qualification target; use documented read-only APIs, no private API dependency or fork.
- Structured typed IR drives the deterministic compiler; native HTML/CSS/SVG/font output remains optional evidence or individually qualified input. No automatic passthrough and no flattened whole-board exports.
- Faithfulness takes priority: unsupported/inaccessible fields must carry source-linked diagnostics. Respect explicitly selected boards; never fall back silently to the first board. Missing override provenance, unavailable font bytes/rights, crop metadata and overlay anchors remain limitations to validate or diagnose.
- Initial qualification targets: at most 1% differing pixels per supported fixture/state at threshold 0.1, key geometry within 2 CSS px, and supported authored duration within ±50 ms. No relaxation without owner approval.
- Proposed licensing direction accepted: Apache-2.0 for independently authored Tessera software and MIT for eligible Tessera-owned export scaffold. Applying licenses remains subject to confirming rights holders, scope and dependency obligations; no license text or redistribution rights have been asserted by this record.

## Authorized M1 scope

1. Build the actual TypeScript/npm-workspace plugin foundation with a version-specific read-only adapter and explicit selection. Preserve the M0 probe as evidence.
2. Implement the IR v1 schema/validator and bounded capture/transport with stable scoped identities, hierarchy, ordering, basic geometry and paint, and explicit availability states. Capture native outputs separately; qualify one authorized local asset path.
3. Install the packaged plugin on actual Penpot 2.20.0; capture a synthetic selected board and retain reviewed, reproducible normalized snapshots and diagnostic evidence. Exercise empty/non-board selection and explicit multi-board selection boundary; no unintended design reads or mutations.
4. Unit-test schema, references, names/ordering, missing versus zero values, unknown shapes, invalid inputs, bridge and cancellation. Verify the build and actual host integration; record commands, exit codes and limitations.
5. Present an inspectable working capture and evidence report at the M1 stakeholder gate. Do not begin React/Vite ZIP compilation (M2), claim unverified token/component/motion fidelity, or deploy publicly.

No new paid infrastructure, inference budget, upstream code copying, or unrelated modifications are authorized. Local implementation is the next action. Keep main unchanged until the maintainer authorizes integration.
