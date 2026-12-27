# First-release licensing approval checklist

**Draft for review only.** No new grant was made, and no first-party license file or SPDX declaration was added. See the [licensing decision brief](../project/M6-LICENSING-DECISION.md) for the alternatives. Local development and qualification can continue while approval is pending.

## Proposed structure, conditional on approval

| Approved surface | Proposed placement after approval | Scope |
|---|---|---|
| Apache-2.0 tool code | Root `LICENSE`, attribution `NOTICE` where required, and a scope statement identifying exceptions; retain all existing third-party notices. Ship the approved tool notices with any distributable compiled plugin. | Independently authored plugin, IR, compiler, exporter, tooling, and documentation cleared by the rights holder. Exclude third-party code, fonts, media and other separately licensed or uncleared material. |
| MIT reusable scaffold | Scoped source notice such as `LICENSES/tessera-scaffold-MIT.txt`; on fresh exports, include `licenses/tessera-scaffold-MIT.txt` and a scope statement in the ZIP. Keep separate font and media notices. | Confirm the reusable, Tessera-owned portions of `packages/exporter/template/`, export instructions and configuration, and shared layout, theme, text, navigation, overlay and motion helpers listed in the decision brief. Some emitted files mix reusable boilerplate with design-derived output; the grant covers the approved boilerplate, not the user's app or artwork as a whole. |
| Third-party material | Human-readable notices alongside the artifact whose bytes are distributed. | Match the actual files; dependency pins, package metadata, runtime bundles and standalone source ZIPs are different inventories. Do not introduce a blanket `package.json` license for customer exports. |

## Confirm before public release

- [ ] Frank and any other relevant rights holders confirm authority to license the proposed file ranges, the approved copyright names/years, and any exceptions or employment/client claims. The reviewed Git history lists one author display name. That is provenance evidence, not proof of copyright ownership or clearance of any copied material.
- [ ] Approve Apache-2.0 for the identified independent tool-code scope, including the patent terms and notice handling.
- [ ] Independently approve MIT for the identified reusable scaffold/helpers and the exact wording that separates them from work derived from the user's design. Approve the ZIP notice placement.
- [ ] Approve the artifact-specific third-party notice set below and confirm any outstanding provenance, source-disclosure, trademark or attribution obligations. Continue holding outside code contributions until terms are adopted.
- [ ] Approve the exact release version, artifacts and distribution channel. Implement only the approved notice changes, rebuild, renew checksums and smoke checks, and audit the final package/ZIP before authorizing publication. Do not change the accepted AETHER baseline; any post-clearance sample is a separately named artifact.

## Verified third-party notice inventory

- **Plugin browser files:** A build-time module inventory reproduced the accepted host, UI and worker JS bytes. It found `@noble/hashes` 2.5.1, `fflate` 0.8.4, React and React DOM 19.3.1, `scheduler` 0.28.0 and Zod 4.6.7. All six installed packages report MIT, match their locks and supply a `LICENSE` file. The draft sidecar carries copies of the actual notices. `@penpot/plugin-types` is MPL-2.0 declaration-only; it was not in the browser module inventory. `lightningcss` and other build-time packages are separate from shipped browser modules. See the [locked dependency inventory](../../fixtures/m5/stakeholder-review/audit/licenses.json).
- **Embedded plugin fonts:** Byte matching found five unchanged WOFFs in the plugin UI: Source Sans Pro Regular, Bold, Italic and Bold Italic, plus Work Sans Regular. The corresponding SIL OFL 1.1 notices are staged independently of the tool license. The [font provenance](../../packages/exporter/assets/README.md) records original notices and reserved-name handling.
- **Accepted AETHER source ZIP:** dependency code is resolved from manifests/locks on install. The ZIP already carries the Source Sans Pro Regular OFL text and a generic image-permissions notice. All 16 packaged JPEGs match their credited fixture bytes; the source Wikimedia Commons records still list Daderot/CC0 for the two Fallingwater photographs and Edward Stojakovic/CC BY 2.0 for Eames House Interior. Preserve the [specific photo attribution](../../fixtures/m4.6/assets/README.md) beside the original ZIP, including change disclosure for the modified images. No user content or third-party material is covered by a proposed MIT scaffold grant.
- **Built AETHER app:** the qualified production JS reproduces with React, React DOM and `scheduler` only. If distributing `dist/`, ship their actual MIT notices as well as the OFL and photo attribution with that distribution. Do not assume the ZIP-level notices automatically travel with a copy of `dist/`.

Live audits were rerun against the unchanged tool and sample dependency locks and reported zero advisories. Audit results do not establish ownership or settle copyright obligations. The staged sidecars and receipts are for rights review; the accepted binary and example archives are unchanged.
