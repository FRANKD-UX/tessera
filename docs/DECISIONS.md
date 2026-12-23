# Architecture decisions

## Accepted product direction

- Independent Penpot plugin; no ADA integration in the initial release.
- React + TypeScript + Vite standalone project export.
- Deterministic conversion with no inference or Penpot dependency in the exported application's runtime.
- Preserve authored design and supported behavior; diagnose unsupported features.
- Inspect actual Penpot APIs and existing code generation before deciding whether to reuse or implement conversion.

## Pending M0 decisions

- Supported Penpot version and documented API coverage.
- Token, component, asset, and prototype interaction extraction capabilities.
- Upstream code reuse and licensing implications.
- Export packaging mechanism and exact tooling versions.
- Proposed visual comparison tolerances and qualification fixture details.

See [engineering specification](ENGINEERING-SPEC.md) for the proposed architecture and gates. Record evidence, alternatives and maintainer disposition for each subsequent decision.
