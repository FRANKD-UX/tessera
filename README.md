# Tessera

**Design visually. Export faithfully.**

Tessera is a planned Penpot-to-React compiler for designers and developers who want to turn editable visual designs into standalone frontend applications without hand-coding every visual detail.

> **Status:** M1 local qualification. The [read-only capture plugin](apps/plugin/README.md) runs on Penpot 2.20.0; standalone project export is a later milestone.

## The goal

Design in [Penpot](https://penpot.app/), select your boards, review export diagnostics, and download a ZIP containing editable React, TypeScript, CSS, local assets and Vite configuration.

Once Tessera is implemented, you will extract the generated project, open its root directory and run:

```bash
npm install
npm run dev
```

The exported website should match the approved design, preserve supported behavior and run without Penpot or AI inference. The commands above describe the future exported application, not the current repository.

## Planned capabilities

- Design tokens, themes, typography, visual effects and assets.
- Reusable components, variants and overrides.
- Authored flex/grid layouts, constraints and responsive mappings.
- Supported navigation, overlays, interactions and animated transitions.
- Export diagnostics for unsupported or inaccessible properties.
- Deterministic, inspectable React code and visual-fidelity verification.

## Architecture

```text
Penpot boards → read-only plugin adapter → validated design IR
              → TypeScript compiler → React/CSS/assets → ZIP
              → standalone React + Vite application
```

The stack is TypeScript, React, Vite, CSS Modules, npm workspaces, Vitest and Playwright. M0 measured native generation and API coverage; M1 implements the Penpot adapter and IR capture. No separate server or inference service is planned for ordinary exports.

## Roadmap

| Milestone | Outcome |
| --- | --- |
| M0 | Validate Penpot capabilities and architecture |
| M1 | Installable plugin and structured design extraction |
| M2 | First runnable standalone React export |
| M3 | Components, tokens and visual fidelity |
| M4 | Layouts, responsive mappings, interactions and motion |
| M5 | Security, reliability and testing |
| M6 | Packaged qualification and release acceptance |

## Documentation

- [Engineering specification](docs/ENGINEERING-SPEC.md) — complete product contract, architecture, requirements and acceptance gates.
- [Agent instructions](AGENTS.md) — development handoff and execution boundaries.
- [Project status](docs/STATUS.md) — milestone progress.
- [Architecture decisions](docs/DECISIONS.md) — agreed direction and pending decisions.
- [Contributing](CONTRIBUTING.md) — community participation and contribution workflow.

## Contributing and licensing

Tessera is intended to become a community-driven open-source project. Technical discussion and issue reports are welcome. The repository is public, but an open-source license remains pending review of upstream code reuse; please see [CONTRIBUTING.md](CONTRIBUTING.md) before submitting code.

Tessera is an independent project, not an official Penpot product.
