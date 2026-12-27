# M6 licensing and distribution decision — pending

The [M0 licensing review](../discovery/M0-LICENSING-REVIEW.md) recommended separate terms for Tessera and for reusable code copied into exports. Neither that recommendation nor the M4–M6 technical acceptances grants a license. The [first-release approval checklist](../release/LICENSE-APPROVAL.md) records draft placement and verified artifact notices. Public repository visibility does not remove the [contribution hold](../../CONTRIBUTING.md#licensing). Local development, qualification, and review may continue.

## Decisions for Frank and other relevant rights holders

| Decision | Material in scope | Confirmation required |
|---|---|---|
| Tessera project license | Independently authored plugin, IR, compiler, exporter, tooling, and project documentation. Third-party dependencies, copied upstream material, and design/media fixtures need their own terms. | Confirm ownership or authority to license the included files, approved copyright names, tool license, any exclusions, and notice placement. |
| Export scaffold and helpers | Tessera-authored starter/configuration in `packages/exporter/template/`, the generated README/hosting instructions, and reusable portions emitted by `navigation.ts`, `routed-page.ts`, `responsive-page.ts`, `overlay-runtime.ts`, `motion-runtime.ts`, `text-flow.ts`, `tokens.ts`, `ink-coverage.ts` and shared style/entry code. Identify the exact approved portions before adding a notice. | Confirm a separate grant for copying, modifying and redistributing that code in customer applications. Approve the scoped notice and its inclusion in each ZIP. The design-derived app, author-provided content, third-party packages, fonts and images keep their existing ownership/terms. |
| Distribution contents and notices | Packaged plugin bundle, editable export ZIP, and an app's built `dist/` are distinct artifacts. | Approve exact third-party notices for each shipped artifact, corresponding source/access if covered MPL material is actually shipped, and any media attribution. Confirm the intended channel and artifacts before publishing. |

## Options

| Tool / scaffold | Implication |
|---|---|
| **Apache-2.0 tool / MIT scaffold — recommended for confirmation** | Permissive reuse of independently authored tool code with an express contributor patent grant and Apache notice obligations. Scoped MIT terms make reusable export boilerplate easy to incorporate in customer applications while retaining the copyright and permission notice. |
| MIT tool / MIT scaffold | Simpler uniform permissive terms and notices; MIT does not contain Apache's express patent grant and patent termination language. Keep a separate scaffold notice to avoid suggesting the user's whole app becomes MIT. |
| MPL-2.0 tool / MIT scaffold | File-level copyleft for distributed modifications to covered tool files, including corresponding-source obligations when covered executables are shipped. A separate permissive scaffold grant keeps export boilerplate usable without imposing the tool's copyleft on the rest of an app. |
| Continue internal-only qualification pending a decision | Leaves all grants unchanged. Do not advertise permission for external reuse or distribute the public plugin/release; keep using this locally qualified package for review. |

See the license texts for [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0), [MIT](https://opensource.org/license/mit), and [MPL-2.0](https://www.mozilla.org/en-US/MPL/2.0/). The recommendation does not select or grant a license.

## Third-party boundaries already evidenced

- Penpot is integrated through the public read-only API; `@penpot/plugin-types` is a build-time declaration dependency, not a Penpot implementation copied into the editable export. Actual upstream code or borrowed examples would need their own review under the applicable MPL or MIT terms.
- Review [pinned dependency and notice inventory](../../fixtures/m5/stakeholder-review/audit/licenses.json) against the exact shipped bundles. React and React DOM are MIT; build-only packages and packages bundled into a runnable production app are separate cases. Live dependency audit results are advisory results, not redistribution grants.
- The current AETHER ZIP contains the verified Source Sans Pro font with its SIL OFL notice, and 16 permission-attested raster assets. Preserve the [specific photo attribution](../../fixtures/m4.6/assets/README.md) with redistributed artifacts. Permission attestations and a generic image notice are not a substitute for required attribution. Nothing here licenses user artwork, shared-library assets, other fonts or Penpot branding.

**Recommended release action:** obtain explicit confirmation of the two grants, holder names, scope/exclusions and required notices, then apply them in a small release-preparation change. Rebuild and audit the exact affected packages and export ZIPs and submit the new evidence for owner release authorization. Until that decision, M6 technical evidence may be reviewed without shipping a public release.
