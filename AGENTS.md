# Tessera — Agent instructions

## Product contract

Read [the engineering specification](docs/ENGINEERING-SPEC.md) in full before making changes. It is the source of truth for scope, architecture, requirements and acceptance gates.

Tessera is an independent Penpot-to-React compiler. The designer authors the design; Tessera translates it without redesigning it. Ordinary exports must be deterministic, local and inference-free. A ZIP must contain editable React + TypeScript + Vite source, not a screenshot or flattened board.

## Execution

- M3 is closed within its [qualified scope](docs/handoffs/M3.6-ACCEPTANCE.md), and [M4.2 is accepted](docs/handoffs/M4.2-ACCEPTANCE.md). Preserve baseline evidence and consult the architecture, IR and M0 capability matrix before extending the pipeline.
- [M4.6](docs/handoffs/M4.6-ACCEPTANCE.md) and [M5](docs/handoffs/M5-ACCEPTANCE.md) are accepted. Keep their evidence intact. Execute M6 qualification on `feature/m6-packaged-qualification` and stop for stakeholder acceptance and the separate licensing/distribution decision before a release or merge into `main`.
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

## Current task

Deliver [M6 packaged qualification](docs/specifications/M6-PACKAGED-QUALIFICATION.md). Author synthetic fixtures separately from the read-only production plugin. No public deployment or paid budget is granted by this file.
