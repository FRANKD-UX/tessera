# Tessera — Agent instructions

## Product contract

Read [the engineering specification](docs/ENGINEERING-SPEC.md) in full before making changes. It is the source of truth for scope, architecture, requirements and acceptance gates.

Tessera is an independent Penpot-to-React compiler. The designer authors the design; Tessera translates it without redesigning it. Ordinary exports must be deterministic, local and inference-free. A ZIP must contain editable React + TypeScript + Vite source, not a screenshot or flattened board.

## Execution

- M3.4 is accepted within its [qualified scope](docs/handoffs/M3.4-ACCEPTANCE.md). Preserve all baseline evidence and consult the architecture, IR and M0 capability matrix before extending the pipeline.
- Implement M3.5 according to Frank's supplied specification. Stop for M3.5 stakeholder acceptance; subsequent workstreams and M4 require separate authorization.
- Follow the milestone sequence and acceptance gates in the specification. Preserve stable contracts and use small, reviewable commits.
- Report unsupported or uncertain properties and interactions explicitly; do not invent missing metadata or silently discard it.
- Keep design access read-only. Do not use private APIs, fork Penpot, deploy publicly, purchase services or send private designs to external inference without explicit approval.
- Test with synthetic fixtures. Verify the packaged plugin against real Penpot and the clean exported application in a browser. Record commands, results, screenshots/diffs and reproducible evidence.
- Record status and decisions in `docs/STATUS.md` and `docs/DECISIONS.md`. Handoffs include changed files, checks, outcomes, blockers and next steps.
- No backend, Next.js, AI design generation or ADA integration in the initial scope.

## Browser qualification resources

- Use one dedicated Chrome instance and one reusable qualification tab for all Tessera milestones. Reuse the authenticated session via loopback CDP where possible; navigate the same tab between Penpot, the Tessera panel and the standalone app. Run browser tests sequentially.
- Save screenshots to disk before navigating away and compare pixels and geometry programmatically. The stakeholder review uses the same single tab in place of separate review tabs. Preserve all visual thresholds, functional checks and evidence requirements.
- Close agent-created temporary tabs and browser processes after use, and keep only necessary local servers running. Leave Frank's personal tabs and unrelated processes alone.

## First task

Deliver [M3.5 Reusable Components and Variants](docs/specifications/M3.5-COMPONENTS-AND-VARIANTS.md), including FORMA live qualification, the mandatory Nocturne rerun and preservation of AUREL theme switching and token propagation. Author synthetic fixtures separately from the read-only production plugin. No public deployment or paid budget is granted by this file.
