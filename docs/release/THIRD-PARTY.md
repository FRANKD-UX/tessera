# Third-party notices for Tessera 0.1.0

These materials retain their own terms. The [first-party license boundaries](../../LICENSING.md) do not cover them.

| Artifact | Material and verified terms | Notice location |
|---|---|---|
| Plugin host/UI/worker | `@noble/hashes` 2.5.1, `fflate` 0.8.4, React 19.3.1, React DOM 19.3.1, `scheduler` 0.28.0, Zod 4.6.7: MIT | Original pinned package texts in `licenses/third-party/` in the plugin TAR. |
| Plugin font catalog | Source Sans Pro 1.050 Regular, Bold, Italic and Bold Italic, and Work Sans Regular 2.010: SIL OFL 1.1 | Both original OFL notices in `licenses/third-party/`. See [font provenance and reserved names](../../packages/exporter/assets/README.md). |
| Source export | Approved raster assets and any emitted catalog fonts; npm dependencies are referenced by manifest/lock, not bundled as dependency code in the source ZIP | `licenses/` in the ZIP carries emitted font notices, scoped scaffold MIT text, and the image permission record when applicable. Distributors supply actual media attribution and preserve installed dependency notices. |
| AETHER example | 16 credited JPEGs, including CC BY 2.0 About imagery and CC0 Fallingwater imagery; Source Sans Pro Regular | Specific photo attribution and change disclosure accompany the separately named release example bundle. The example source ZIP carries the OFL notice. [Photo provenance](../../fixtures/m4.6/assets/README.md). |
| Separately built AETHER `dist/` | React, React DOM and `scheduler` (MIT), OFL font and approved images | If distributing the compiled site, include these applicable notices and photo credits with it. A built site is not a release asset in this set. |

`@penpot/plugin-types` 1.7.0 (MPL-2.0) is used as build-time declarations; it is not in the emitted browser modules. `lightningcss` and other build tools are not copied into the editable source ZIP or the plugin browser modules. See the [pinned install and notice inventory](../../fixtures/m5/stakeholder-review/audit/licenses.json). A live dependency audit checks reported advisories, not permission to redistribute or overall security.
