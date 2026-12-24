# M2 stakeholder review — actual Penpot-to-React export

**Gate:** Maintainer acceptance pending. **Branch:** `feature/m2-react-export`. **Accepted M1 baseline:** `4182510c75af8552796582b94118091e62b8c6e0`. **Qualified implementation:** `64cd9493e159660f271e3b172129323dc8b92a03`.

The packaged **Tessera M2** plugin downloaded an editable React, TypeScript and CSS Modules project from a real Penpot 2.20.0 selection. The extracted project installed cleanly, ran under Vite, and passed its own TypeScript and production build. Both generated browser renders met the visual gate.

| Browser run, 400×300 at 1× | Pixels differing at threshold 0.1 | Maximum key geometry difference | Off-origin requests |
| --- | ---: | ---: | ---: |
| `npm run dev` | 373 of 120,000 (**0.311%**) | **1 CSS px** | 0 |
| `npm run preview` after `npm run build` | 373 of 120,000 (**0.311%**) | **1 CSS px** | 0 |

The approved limits are 1% and 2 CSS px. Pixelmatch includes antialiasing differences with no ignore regions. The rectangle, image, and all DOM layer boxes matched their reference bounds exactly. The text's painted ink began one pixel higher in Chrome; the remaining pixel differences are in that text region. The browser verified the local font loaded and the 16×16 image decoded. It allowed only the generated application's own origin for HTTP and WebSocket, with no Penpot or plugin access.

## Evidence to inspect

| Artifact | What it shows |
| --- | --- |
| [Actual project ZIP](../../fixtures/m2/evidence/tessera-react-project.zip) | Downloaded by the plugin's browser link. Includes editable source, `package-lock.json`, asset notices, export manifest and source-linked diagnostics. |
| [Synthetic fixture](../../fixtures/m2/README.md) and [captured IR](../../fixtures/m2/evidence/selected-board.ir.json) | Authored gray rectangle, uniform Source Sans Pro Regular text, and an original 16×16 PNG on a fixed freeform board. |
| [Original Penpot PNG](../../fixtures/m2/evidence/penpot-reference.png) | Native 1× export of the explicitly selected board from the existing read-only M0 probe; used as the visual reference only. |
| [Development render](../../fixtures/m2/evidence/browser-dev.png), [diff](../../fixtures/m2/evidence/browser-dev-diff.png) | Browser output from a clean extraction and `npm run dev`. |
| [Production render](../../fixtures/m2/evidence/browser-production.png), [diff](../../fixtures/m2/evidence/browser-production-diff.png) | Browser output from the production preview of the same archive. |
| [Visual metrics](../../fixtures/m2/evidence/visual-difference.json) and [plugin screenshot](../../fixtures/m2/evidence/plugin.png) | Pixel and geometry details, and the resulting download UI. |
| [Command checks](../../fixtures/m2/evidence/command-checks.txt), [live export checks](../../fixtures/m2/evidence/live-checks.txt), [capture regression](../../fixtures/m2/evidence/capture-regression.txt) | Root/test/build results, the archive checksum before extraction, and live Penpot behavior. |

The ZIP was downloaded twice from the real plugin with the same selection; both downloads had SHA-256 `d8292b1774c0960e41ef0b648fb56f90e10ab3f90eb5bb0441fbd545b3c0345d`. M1 capture regression also passed on the earlier fixture. Multi-board capture still works; preflight blocks its use for M2 export. The qualification ran with Node 22.23.4, npm 10.9.9, Chrome 159.0.8154.112, Playwright 1.66.1 and local Penpot 2.20.0 (WebGL). Root lint, strict typecheck, all 15 unit tests and both plugin builds passed. The root dependency audit and clean generated `npm install` reported zero vulnerabilities.

## Reproduce

To inspect the downloaded artifact directly, extract the ZIP into an empty directory and run these commands from the extracted project root:

```sh
npm install
npm run dev
# Production typecheck and bundle:
npm run build
npm run preview
```

To reproduce the plugin-to-browser qualification, build and serve the plugin on loopback with `npm ci`, `npm run build`, and `npm run preview`. In another terminal serve the existing reference probe with `npm --prefix docs/discovery/m0-probe ci` and `npm --prefix docs/discovery/m0-probe run serve`. In a disposable authenticated Chrome profile, use the [synthetic board](../../fixtures/m2/README.md) and run:

```sh
CHROME_BIN=/path/to/google-chrome \
TESSERA_CHROME_PROFILE=/path/to/disposable-profile \
TESSERA_WORKSPACE_URL='http://localhost:19001/<synthetic-workspace>' \
TESSERA_EVIDENCE_DIR=/path/to/local-evidence \
npm run test:export
```

The harness installs or opens both manifests, captures the authored selection, verifies acknowledgment is required, downloads twice, obtains the native reference, extracts the real ZIP with `unzip`, and checks development and production in isolated browser contexts. Recreated Penpot boards have different source IDs and archive checksums; repeated downloads from each unchanged board must still agree. See the [manual plugin instructions](../../apps/plugin/README.md) for selection and export steps.

## Scope for acceptance

This is a static one-board export with editable React layers, a fixed viewport, basic colors and geometry, qualified simple regular text, and the exact licensed local font and verified synthetic image. The [asset evidence](../../packages/exporter/assets/README.md) documents the font's OFL permission and the [fixture](../../fixtures/m2/README.md) documents the original swatch. An arbitrary PNG is excluded unless it matches the verified byte entry; the user sees the missing paint finding. General image crop, advanced transforms and paints, full type styles, reusable Penpot components, tokens, responsive layouts, and prototype execution remain outside this result.

The downloaded artifact is marked **partial** because findings remain, including the unread token catalog, unavailable crop metadata and unresolved image semantics; the fixture matches within the tested limits. Packaging is local and does not change the design. Approve this bounded vertical slice before authorizing any M3 or M4 work.
