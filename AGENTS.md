# Tessera — Agent instructions

## Product contract

Read [the engineering specification](docs/ENGINEERING-SPEC.md) in full before making changes. It is the source of truth for scope, architecture, requirements and acceptance gates.

Tessera is an independent Penpot-to-React compiler. The designer authors the design; Tessera translates it without redesigning it. Ordinary exports must be deterministic, local and inference-free. A ZIP must contain editable React + TypeScript + Vite source, not a screenshot or flattened board.

## Execution

- M2 and M2.1 are accepted within their [qualified scope](docs/handoffs/M2-ACCEPTANCE.md). Preserve the baseline evidence and consult the architecture, IR and M0 capability matrix before extending the pipeline.
- Implement M3.1 only. Stop for stakeholder review before M3.2; subsequent M3 workstreams and M4 require separate authorization.
- Follow the milestone sequence and acceptance gates in the specification. Preserve stable contracts and use small, reviewable commits.
- Report unsupported or uncertain properties and interactions explicitly; do not invent missing metadata or silently discard it.
- Keep design access read-only. Do not use private APIs, fork Penpot, deploy publicly, purchase services or send private designs to external inference without explicit approval.
- Test with synthetic fixtures. Verify the packaged plugin against real Penpot and the clean exported application in a browser. Record commands, results, screenshots/diffs and reproducible evidence.
- Record status and decisions in `docs/STATUS.md` and `docs/DECISIONS.md`. Handoffs include changed files, checks, outcomes, blockers and next steps.
- No backend, Next.js, AI design generation or ADA integration in the initial scope.

## First task

Deliver M3.1: bounded, permission-aware extraction and local packaging of general Penpot-hosted raster assets, with a fresh editable React/Vite ZIP and reproducible visual qualification. No public deployment or paid budget is granted by this file.
