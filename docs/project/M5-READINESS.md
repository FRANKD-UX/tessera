# M5 readiness after integrated qualification

This records work for stakeholder review. M5 implementation requires separate authorization.

## Release blockers

| Area | Required before release |
|---|---|
| Security and dependencies | Run a live registry dependency audit for the repository and the exported locked app. The earlier live audit limitation remains open; a lockfile-only result cannot establish the absence of currently known vulnerabilities. Review source/bridge origin validation, untrusted SVG, CSS and URLs, ZIP names and limits, cancellation, and source mutation permissions. |
| Licensing and redistribution | Confirm project and scaffold licensing, all font notices and image attestations. Document how designers supply asset attribution, and verify that exports intended for separate redistribution carry or accompany that attribution. |
| Export validation, recovery and large designs | Exercise malformed captures, stale selections, navigation during capture, cancellation and failure/retry semantics; verify diagnostics, visible progress and that no partial artifact is presented as a success. Measure behavior near board, node, IR and asset ceilings. |
| Browser compatibility and accessibility | Run the supported-scope fidelity, keyboard, modal and reduced-motion checks across intended browser/version combinations. Keep native timing uncertainty and renderer-specific text limitations visible. |
| Installation, distribution and release reproducibility | Specify supported Penpot and Node versions. Verify packaged manifest and origin, install/upgrade a pinned production build, reproduce release hashes and independent clean ZIP creation, and recheck that download and rendering remain local. |
| Documentation | Publish supported and unsupported scopes, fallback diagnostics, designer workflow, licensing, offline runtime, and hosting requirements for direct links and history fallback. Resolve outstanding M4.6 qualification gates before calling the integrated workflow qualified. |

## Improvements to prioritize using observed costs

- Reduce manual routing/overlay and per-asset configuration effort, including obscure anchor terminology and accidental loss of reviewed settings.
- Use AETHER capture, packaging, ZIP and bundle measurements to prioritize performance work. Track peak memory and UI responsiveness as design size increases before defining targets.
- Make diagnostics easier to group by affected board/layer, especially when designs approach the existing selection and asset bounds.
