# First-release licensing decision — approved

Frank explicitly confirmed authority and approved Apache-2.0 for Tessera's original tool code, MIT for its original generated scaffold, and artifact-specific notices subject to third-party terms. The approval identifies the holder as **Frank**, used as recorded in the notices. The [applied scope](../../LICENSING.md) excludes third-party and user-owned material. This does not authorize publication.

## Applied structure

| Approved surface | Proposed placement after approval | Scope |
|---|---|---|
| Apache-2.0 tool code | Root `LICENSE`, `NOTICE` and `LICENSING.md`, also packaged for distribution. | Independently authored plugin, IR, compiler, exporter, tooling, and documentation cleared by Frank. Separately licensed and user/third-party material is excluded. |
| MIT reusable scaffold | Canonical text and scope in `packages/exporter/template/licenses/`, emitted under `licenses/` in new ZIPs. | Tessera-owned starter/configuration and reusable helper portions. In mixed files the grant covers reusable scaffolding, not the user's design or the app as a whole. |
| Third-party material | Human-readable notices alongside the artifact whose bytes are distributed. | Match the actual files; dependency pins, package metadata, runtime bundles and standalone source ZIPs are different inventories. Do not introduce a blanket `package.json` license for customer exports. |

## Approval and publication boundary

- [x] Frank confirms authority for the original tool and scaffold scopes and approves Apache-2.0/MIT respectively, with applicable artifact notices.
- [x] Keep separate dependency, font and media terms; license only independently authored material.
- [ ] Record the final distribution decision before publishing `v0.1.0` or uploads. The accepted M6 files remain unchanged.

## Verified third-party notice inventory

- **Plugin browser files:** A build-time module inventory reproduced the accepted host, UI and worker JS bytes. It found `@noble/hashes` 2.5.1, `fflate` 0.8.4, React and React DOM 19.3.1, `scheduler` 0.28.0 and Zod 4.6.7. All six installed packages report MIT, match their locks and supply a `LICENSE` file. The draft sidecar carries copies of the actual notices. `@penpot/plugin-types` is MPL-2.0 declaration-only; it was not in the browser module inventory. `lightningcss` and other build-time packages are separate from shipped browser modules. See the [locked dependency inventory](../../fixtures/m5/stakeholder-review/audit/licenses.json).
- **Embedded plugin fonts:** Byte matching found five unchanged WOFFs in the plugin UI: Source Sans Pro Regular, Bold, Italic and Bold Italic, plus Work Sans Regular. The corresponding SIL OFL 1.1 notices are staged independently of the tool license. The [font provenance](../../packages/exporter/assets/README.md) records original notices and reserved-name handling.
- **Accepted AETHER source ZIP:** dependency code is resolved from manifests/locks on install. The ZIP already carries the Source Sans Pro Regular OFL text and a generic image-permissions notice. All 16 packaged JPEGs match their credited fixture bytes; the source Wikimedia Commons records still list Daderot/CC0 for the two Fallingwater photographs and Edward Stojakovic/CC BY 2.0 for Eames House Interior. Preserve the [specific photo attribution](../../fixtures/m4.6/assets/README.md) beside the original ZIP, including change disclosure for the modified images. No user content or third-party material is covered by a proposed MIT scaffold grant.
- **Built AETHER app:** the qualified production JS reproduces with React, React DOM and `scheduler` only. If distributing `dist/`, ship their actual MIT notices as well as the OFL and photo attribution with that distribution. Do not assume the ZIP-level notices automatically travel with a copy of `dist/`.

The [distribution notice inventory](THIRD-PARTY.md) records the placements for the actual release artifacts. The prior acceptance artifacts remain unchanged.
