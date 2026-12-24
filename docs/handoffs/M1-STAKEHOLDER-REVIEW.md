# M1 stakeholder review — read-only Penpot capture and IR v1

**Gate:** Maintainer acceptance pending. **Branch:** `feature/m1-plugin-ir`. **Accepted M0 base:** `71eaabb4faf2067d9c95c6426a750a05d1e2f436`. **Qualified implementation:** `0823f41f16f92495057e5ab7900c50281973af44`.

The packaged Tessera plugin installed on the existing self-hosted **Penpot 2.20.0**. A live capture of two selected synthetic boards delivered valid IR v1 with **5 nodes, 1 verified PNG and 12 source-linked diagnostics**. A second capture of the same selection produced byte-identical normalized JSON. Empty, non-board and mixed selections were rejected; the unselected ellipse was outside the capture boundary.

## What to review

| Artifact | Evidence |
| --- | --- |
| [Local plugin and install instructions](../../apps/plugin/README.md) | Build the Penpot host IIFE and React iframe. Install the manifest at `http://localhost:19003/manifest.json` on the local Penpot instance. |
| [Synthetic fixture](../../fixtures/m1/README.md) and [normalized IR](../../fixtures/m1/evidence/selected-boards.ir.json) | Two actual board roots (298×180 and 320×180), ordered child links, scoped source IDs, text, measured geometry, basic paint, and explicit gaps. |
| [Capture panel](../../fixtures/m1/evidence/capture.png) and [diagnostics panel](../../fixtures/m1/evidence/diagnostics.png) | Browser screenshots clipped to the installed plugin iframe. |
| [Native evidence summary](../../fixtures/m1/evidence/native-summary.json) | Native HTML/CSS/SVG and qualified font CSS returned alongside the IR; counts and associations recorded without publishing raw snippets or their resource URLs. |
| [Live checks](../../fixtures/m1/evidence/live-checks.txt) and [command output](../../fixtures/m1/evidence/command-checks.txt) | Test results and packaging checks. |

### Verified live

- The installed manifest used only `content:read`. The live harness observed no editor `update-file` request during capture; it did not invoke editor endpoints. The adapter uses documented public methods and only walks the selected boards and their descendants. Its selection/revision and watched-shape checks are conservative, not transactional.
- The 100-byte PNG returned by `ImageData.data()` had the exact SHA-256 of the uploaded [16×16 original](../../fixtures/m1/source-image.png): `e8eec0d4fd5e30636177b752c42f0809c112f3dea487abb6e805dcdf6b14f229`. The React iframe verified its dimensions, length and digest against the IR metadata. Assets are inert bytes in a separate payload; redistribution rights are unconfirmed.
- Unchanged capture output had SHA-256 `27b244d72cf298a3cd7fe372bb62b38ac9b524b89c6e6c9f5245b89af8ad098b` before the evidence file's final newline. The selected hierarchy was checked in the returned IR. A live bridge cancel emitted progress followed by `cancelled` with no result; a malformed protocol version was rejected by the actual host. Unit tests separately cover a cancellation while image reading is pending and a late completion.
- The real Penpot sandbox required a host bundle without `URL`, `AbortController` or Web Crypto globals. Build-time origins, a cooperative job controller and a pure-JS SHA-256 implementation address that constraint. The packaged host and the React iframe both validate capture data.
- Qualified local `dist/plugin.js` SHA-256: `07b4787c1564cabec3cf2ab95f16a627b9282239ea39686a0c57adcf5aabf754`. The evidence snapshot, including its final newline, is `db4056f03484698b2b9db7512a0920b5db978fa920cc676e59e1cb2ae1ef31ff`.

### Reproduce

Environment: Node 22.23.4, npm 10.9.9, Chrome 159.0.8154.112, Playwright 1.66.1 and Penpot 2.20.0 (WebGL renderer). From the repository root run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and `npm audit --audit-level=high`. All 11 unit tests passed, covering stable ordering, missing versus zero/default values, unrecognized shapes, graph invariants, protocol validation, PNG guards, stale jobs and cancellation. Both production bundles built; dependency audit reported zero findings. `@penpot/plugin-types` is a build-time declaration only; the runtime npm dependencies are MIT-licensed. The approved licensing direction does not apply a repository license.

With `npm run preview` running and a saved design matching the [fixture instructions](../../fixtures/m1/README.md), run the Playwright qualification with a disposable authenticated Chrome profile. Supply the synthetic workspace URL and local paths through environment variables; do not commit a profile or authentication material:

```bash
CHROME_BIN=/path/to/google-chrome \
TESSERA_CHROME_PROFILE=/path/to/disposable-authenticated-profile \
TESSERA_WORKSPACE_URL='http://localhost:19001/<synthetic-workspace>' \
TESSERA_EVIDENCE_DIR=/path/to/local-evidence \
npm run test:penpot
```

The workspace and manifest are served only on loopback. The script leaves fixture authoring to the normal Penpot UI. The capture sorts selected roots by scoped ID and preserves the host child order per node. Existing M0 tooling and evidence were preserved.

## Remaining limitations and acceptance decision

M1 is a structured capture milestone. PNG crop and raw affine matrices are unavailable publicly; grid, styles beyond basic fills, full text runs, font byte redistribution, reusable component/variant definitions, token catalogs/themes and prototype reconstruction remain outside the implemented subset. Authored conditions the adapter detects are surfaced as diagnostics; the attempted native evidence is for inspection. Cancellation does not interrupt a synchronous native generator or an already-started Penpot byte accessor. No generated-app fidelity, offline runtime or export packaging is claimed.

Accept the qualified capture boundary and documented omissions before authorizing M2. The recommended M2 vertical slice is the first editable React/Vite export for a simple captured board, with a clean install/build and a browser comparison under the [visual strategy](../testing/VISUAL-FIDELITY-STRATEGY.md).
