# First-release candidate handoff

**Historical pre-approval candidate.** [M6 is technically accepted](M6-ACCEPTANCE.md) at `5d98337b64f88c64ff14a4dd3ae28c7d5fbb8bbe`. The later [licensing approval](../release/LICENSE-APPROVAL.md) and [0.1.0 distribution qualification](FIRST-DISTRIBUTION-QUALIFICATION.md) supersede the earlier release-preparation decision; the artifacts below remain unchanged.

## Local artifacts and checks

The review set is in `/tmp/opencode/tessera-first-release/candidate/`. Keep it internal pending approval. Run `sha256sum -c SHA256SUMS` in that directory. The candidate files are copies of the accepted artifacts, not rebuilt replacements:

| File | SHA-256 |
|---|---|
| `tessera-plugin-m6.tar` | `da8b4fd51555c8a12d026180d55b1bf1f981aae378b42b5c074703f0480c7863` |
| `aether-react-project.zip` | `6a14947d7394038450f20f9bb7a85326f418a9d91b0b99813e46ffa88d2a01ea` |

The plugin TAR matched both M6 reproducible builds; the ZIP matched the accepted repository fixture and the actual M6 installed-plugin download. ZIP integrity passed. The dependency probe reproduced exact browser JS bytes for the plugin and sample app to identify shipped modules, then checked installed package versions and upstream notices. Upstream notices and photo credits are staged as separate review sidecars; nothing was inserted into either archive. The `review/` directory alongside `candidate/` holds the bundle, notice and live audit receipts. Both audits reported zero advisories.

The existing [AETHER preview](http://127.0.0.1:19071/) and local packaged plugin remain available. Home and the case-study deep link respond in the single dedicated-tab setup. The custom-origin instructions were checked by building in memory and verifying the exact origins in the host and UI bundles; no alternative endpoints were deployed or browser-qualified. This is artifact reverification, not a second M6 browser qualification. The [accepted timing evidence](../../fixtures/m6/stakeholder-review/timing-history/) retains both pointer misses and the passing keyboard scope; native elapsed timing remains inconclusive.

## Review documents

- [Licensing approval checklist](../release/LICENSE-APPROVAL.md): proposed Apache-2.0 tool and scoped MIT scaffold placements, outstanding ownership confirmations, obligations and notice review. No license applied.
- [Self-hosted Penpot installation](../release/INSTALL.md), [end-to-end quick-start](../release/QUICKSTART.md), [supported features and limitations](../release/SUPPORT.md), and [draft release notes](../release/RELEASE-NOTES.md).
- [Proposed ADA frontend workflow](../project/ADA-FRONTEND-WORKFLOW.md): immutable ZIP → separate editable frontend copy → local read-only project review → editor/Git changes and normal build. The review uses existing documented capabilities; no ADA trial, change or model send was performed.

**Decision required:** confirm ownership, both first-party grants, approved notices and release channel/version. After explicit approval, build a new distribution artifact with the approved notices, verify its checksums and installed smoke path, and obtain publication authorization. Keep the technically accepted AETHER reference unchanged. No public release or merge is part of this candidate.
