# Tessera

**Design visually. Export faithfully.**

Tessera is a Penpot-to-React compiler for designers and developers who want to turn editable visual designs into standalone frontend applications without hand-coding every visual detail.

> **Status:** [Tessera v0.1.0 is published](https://github.com/FRANKD-UX/tessera/releases/tag/v0.1.0). The [publication record](docs/handoffs/TESSERA-0.1.0-PUBLICATION.md) lists verified hashes, qualification scope and remaining limitations. The initial roadmap is closed; the next phase is real-world adoption.

## Quick-start

Use [self-hosted Penpot 2.20.0](docs/release/INSTALL.md). Select an authored board, capture it in Tessera, review any diagnostics and download the standalone project ZIP. For related boards, configure explicit viewport mappings, routes and supported overlays before export.

Extract the ZIP to a new directory. From that project root with Node 22.12+ on the Node 22 line:

```bash
npm ci
npm run dev
```

Edit React, TypeScript and CSS Modules in `src/`. `npm run build` type-checks and creates the production output; `npm run preview` serves it locally. Routed exports include hosting instructions for deep-link fallback. The generated app does not need Penpot or inference. See the [step-by-step quick-start](docs/release/QUICKSTART.md).

## Capabilities within the qualified scope

- Design tokens, themes, typography, visual effects and assets.
- Reusable components, variants and overrides.
- Authored flex/grid layouts, constraints and responsive mappings.
- Supported navigation, overlays, interactions and animated transitions.
- Export diagnostics for unsupported or inaccessible properties.
- Deterministic, inspectable React code and visual-fidelity verification.

See [supported features and limits](docs/release/SUPPORT.md) for unsupported inputs, diagnostics, limits and timing evidence. A partial export makes limitations visible instead of silently claiming full fidelity.

## Architecture

```text
Penpot boards → read-only plugin adapter → validated design IR
              → TypeScript compiler → React/CSS/assets → ZIP
              → standalone React + Vite application
```

The stack is TypeScript, React, Vite, CSS Modules, npm workspaces, Vitest and Playwright. To work on the plugin locally, run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` from the Tessera checkout. See the [plugin usage notes](apps/plugin/README.md) for local preview and package instructions.

## Roadmap

| Milestone | Outcome |
| --- | --- |
| M0 | Validate Penpot capabilities and architecture |
| M1 | Installable plugin and structured design extraction |
| M2 | First runnable standalone React export |
| M3 | Components, tokens and visual fidelity |
| M4 | Layouts, responsive mappings, interactions and motion; [accepted](docs/handoffs/M4.6-ACCEPTANCE.md) |
| M5 | [Security, reliability and testing](docs/specifications/M5-HARDENING.md) |
| M6 | [Packaged qualification and release acceptance](docs/specifications/M6-PACKAGED-QUALIFICATION.md) |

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
- [Release notes](docs/release/RELEASE-NOTES.md) and [security reporting](SECURITY.md).

![AETHER generated from Penpot by Tessera](fixtures/m6/stakeholder-review/browser/react-home-desktop-light.png)

The AETHER example has [separate photo credits](fixtures/m4.6/assets/README.md). The [M6 handoff](docs/handoffs/M6-PACKAGED-QUALIFICATION.md) records the reference, visual measurements and known pointer timing misses.

## Contributing and licensing

Original Tessera tool code is [Apache-2.0](LICENSE). Original reusable export scaffold code is separately [MIT](packages/exporter/template/licenses/tessera-scaffold-MIT.txt), with its scope included in fresh exports. These grants do not license user designs, third-party dependencies, media or fonts. See [LICENSING.md](LICENSING.md), [third-party notices](docs/release/THIRD-PARTY.md) and [contribution instructions](CONTRIBUTING.md).

Tessera is an independent project, not an official Penpot product.
