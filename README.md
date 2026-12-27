# Tessera

**Design visually. Export faithfully.**

Tessera is a planned Penpot-to-React compiler for designers and developers who want to turn editable visual designs into standalone frontend applications without hand-coding every visual detail.

> **Status:** [M4.6 accepted](docs/handoffs/M4.6-ACCEPTANCE.md). The [plugin](apps/plugin/README.md) exports supported boards and explicitly mapped responsive routes from Penpot 2.20.0 to an editable standalone React/Vite project. [M5 technical qualification](docs/handoffs/M5-HARDENING.md) is at stakeholder review.

## The goal

Design in [Penpot](https://penpot.app/), select your boards, review export diagnostics, and download a ZIP containing editable React, TypeScript, CSS, local assets and Vite configuration.

Extract the generated project, open its root directory and run:

```bash
npm install
npm run dev
```

The M2 export preserves the qualified static board features and runs without Penpot or AI inference. These commands run from the extracted project, not the Tessera repository.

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

The stack is TypeScript, React, Vite, CSS Modules, npm workspaces, Vitest and Playwright. M1 implemented the capture adapter and validated IR; M2 adds the compiler, export diagnostics and local ZIP packaging. No separate server or inference service is required for ordinary exports.

## Roadmap

| Milestone | Outcome |
| --- | --- |
| M0 | Validate Penpot capabilities and architecture |
| M1 | Installable plugin and structured design extraction |
| M2 | First runnable standalone React export |
| M3 | Components, tokens and visual fidelity |
| M4 | Layouts, responsive mappings, interactions and motion; [accepted](docs/handoffs/M4.6-ACCEPTANCE.md) |
| M5 | [Security, reliability and testing](docs/specifications/M5-HARDENING.md) |
| M6 | Packaged qualification and release acceptance |

### M3 delivery sequence

| Workstream | Deliverable | Status |
| --- | --- | --- |
| M3.1 | General image and asset support, including user-owned assets | [Accepted](docs/handoffs/M3.1-ACCEPTANCE.md) |
| M3.2 | Multiline typography, mixed text styles and alignment | [Accepted](docs/handoffs/M3.2-ACCEPTANCE.md) |
| M3.3 | Advanced paints, gradients, shadows, masks and vectors | [Accepted](docs/handoffs/M3.3-ACCEPTANCE.md) |
| M3.4 | Design tokens, aliases and themes | [Accepted](docs/handoffs/M3.4-ACCEPTANCE.md) |
| M3.5 | Reusable React components, instances and supported variants | [Accepted](docs/handoffs/M3.5-ACCEPTANCE.md) |
| M3.6 | Integrated visual fidelity qualification | [Accepted; M3 closed](docs/handoffs/M3.6-ACCEPTANCE.md) |

## Documentation

- [Engineering specification](docs/ENGINEERING-SPEC.md) — complete product contract, architecture, requirements and acceptance gates.
- [Agent instructions](AGENTS.md) — development handoff and execution boundaries.
- [Project status](docs/STATUS.md) — milestone progress.
- [Architecture decisions](docs/DECISIONS.md) — agreed direction and pending decisions.
- [Contributing](CONTRIBUTING.md) — community participation and contribution workflow.

## Contributing and licensing

Tessera is intended to become a community-driven open-source project. Technical discussion and issue reports are welcome. The repository is public, but an open-source license remains pending review of upstream code reuse; please see [CONTRIBUTING.md](CONTRIBUTING.md) before submitting code.

Tessera is an independent project, not an official Penpot product.
