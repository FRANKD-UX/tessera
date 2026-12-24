# Tessera — Agent instructions

## Product contract

Read [the engineering specification](docs/ENGINEERING-SPEC.md) in full before making changes. It is the source of truth for scope, architecture, requirements and acceptance gates.

Tessera is an independent Penpot-to-React compiler. The designer authors the design; Tessera translates it without redesigning it. Ordinary exports must be deterministic, local and inference-free. A ZIP must contain editable React + TypeScript + Vite source, not a screenshot or flattened board.

## Execution

- M1 is accepted. Read the [M1 acceptance and M2 authorization](docs/handoffs/M1-ACCEPTANCE.md), the M1 handoff, architecture and IR before implementation.
- Implement M2 only, preserving the disclosed capability limits. Do not begin M3 or M4 until the maintainer reviews M2 evidence.
- Follow the milestone sequence and acceptance gates in the specification. Preserve stable contracts and use small, reviewable commits.
- Report unsupported or uncertain properties and interactions explicitly; do not invent missing metadata or silently discard it.
- Keep design access read-only. Do not use private APIs, fork Penpot, deploy publicly, purchase services or send private designs to external inference without explicit approval.
- Test with synthetic fixtures. Verify the packaged plugin against real Penpot and the clean exported application in a browser. Record commands, results, screenshots/diffs and reproducible evidence.
- Record status and decisions in `docs/STATUS.md` and `docs/DECISIONS.md`. Handoffs include changed files, checks, outcomes, blockers and next steps.
- No backend, Next.js, AI design generation or ADA integration in the initial scope.

## First task

Deliver M2: first standalone, editable React/Vite ZIP through the packaged plugin, a clean local run and build, and reproducible comparison against a synthetic Penpot board. No broad repeated discovery, public deployment, or new paid budget is granted by this file.
