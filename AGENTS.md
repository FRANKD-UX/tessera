# Tessera — Agent instructions

## Product contract

Read [the engineering specification](docs/ENGINEERING-SPEC.md) in full before making changes. It is the source of truth for scope, architecture, requirements and acceptance gates.

Tessera is an independent Penpot-to-React compiler. The designer authors the design; Tessera translates it without redesigning it. Ordinary exports must be deterministic, local and inference-free. A ZIP must contain editable React + TypeScript + Vite source, not a screenshot or flattened board.

## Execution

- Start with M0 (capability discovery) only. Inspect the actual Penpot version, validate documented APIs and reuse options through live probes, and publish the capability matrix, architecture decisions and blockers.
- Do not begin M1 until the M0 evidence and any material decisions are reviewed by the maintainer.
- Follow the milestone sequence and acceptance gates in the specification. Preserve stable contracts and use small, reviewable commits.
- Report unsupported or uncertain properties and interactions explicitly; do not invent missing metadata or silently discard it.
- Keep design access read-only. Do not use private APIs, fork Penpot, deploy publicly, purchase services or send private designs to external inference without explicit approval.
- Test with synthetic fixtures. Verify the packaged plugin against real Penpot and the clean exported application in a browser. Record commands, results, screenshots/diffs and reproducible evidence.
- Record status and decisions in `docs/STATUS.md` and `docs/DECISIONS.md`. Handoffs include changed files, checks, outcomes, blockers and next steps.
- No backend, Next.js, AI design generation or ADA integration in the initial scope.

## First task

Produce M0 capability discovery, not a generic website. No implementation or paid inference budget is granted by this file.
