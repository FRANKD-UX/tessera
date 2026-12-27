# Tessera 0.1.0 — final distribution qualification

**Qualified for the documented scope. Publication awaits Frank's final decision.** Source commit: `0b443b3ebbf4a28b36746bee3e792488aa91c94f` on `release/first-public-candidate`, prepared local tag `v0.1.0`. The [M6 baseline](M6-ACCEPTANCE.md) and prior tags and artifacts remain unchanged. Release version `0.1.0` is the existing plugin package version, distinct from Penpot manifest version `2`.

## Exact distribution assets

Assets are staged in `/tmp/opencode/tessera-v0.1.0-final/distribution/`. Verify `sha256sum -c SHA256SUMS` there. `RELEASE-DESCRIPTION.md` is release text, not an uploaded asset.

| Asset | SHA-256 |
|---|---|
| `tessera-plugin-0.1.0.tar` | `9b3c4e34ae30ea2d0ef873170ed82f65af953cdc0353fcd383924248d4877ebb` |
| `tessera-aether-0.1.0.tar` | `748eb59553ebbc30e85267831c7354e0d540bfd67a1c04b118063aef23b0396c` |
| `SHA256SUMS` | `44acfaee4826793248c6f8c142ad6083e49ac580b4f6ed75d6c893265086428a` |

The sample TAR contains the fresh installed-plugin download and specific photo attribution. Inner `aether-react-project.zip` SHA-256 is `a30aa62807023203fef75808ceeba161951e77a7f7af56a35cb2260f28f4e8f2`. The accepted reference ZIP (`6a14947d7394038450f20f9bb7a85326f418a9d91b0b99813e46ffa88d2a01ea`) was not modified. The [evidence bundle](../../fixtures/release/0.1.0/) records the audited hashes, logs, screenshots, metrics and earlier failures.

## Qualification results

| Gate | Result |
|---|---|
| Reproducible package | Separate clean `npm ci`, lint, strict typecheck, **57 tests**, and two byte-identical full distribution TAR builds. `BUILD-PROVENANCE.json` records the source commit, tool versions, locked dependency digest and exact local origins. Served browser files matched the extracted TAR bytes. |
| Clean install and recovery | Removed the prior plugin entry; reinstalled **Tessera** from the extracted TAR on self-hosted Penpot 2.20.0 in the dedicated Chrome tab. Verified display and consent: `content:read`, `library:read`, `allow:downloads`. Captured 19 boards, 313 nodes, and the explicitly selected/approved images. Capture cancellation left no IR; cancelling the pending worker and simulating a worker load failure produced no download; retry succeeded. |
| Upgrade behavior | The first candidate reused stale HTML because a fixed TAR mtime and an equal file length produced the same weak ETag. The cached HTML requested the previous hashed JS and received 404. The rebuilt candidate has the proper Tessera HTML title and `no-store` preview responses; a conditional request with the old validator returned the new page (`200`). The subsequent install in the same profile succeeded. The installation failure and headers are preserved. |
| Deterministic export and M6 comparison | Two actual AETHER downloads were byte-identical. Compared to M6, all **52 original files** are unchanged and only `licenses/tessera-scaffold-MIT.txt` and `licenses/tessera-scaffold-scope.txt` were added. Fresh extraction, `npm install`, `npm ci`, strict TypeScript and dev/build/preview passed. The resulting `dist/` matched M6 file-for-file. |
| Visual and functional | **38/38** settled states, **six** journeys and **40** responsive width checks passed. Worst raster difference **0.934%** at threshold 0.1 including antialiasing; worst geometry **0.189 CSS px**. Deep-link refresh, history, overlays, keyboard paths, reduced motion and interruption were exercised. Browser reports show zero unexpected errors or unauthorized requests. |
| Motion and regressions | All **seven** generated motion cases passed across the full run and targeted keyboard replay; maximum qualifying frame gap **50 ms**, worst elapsed error **31.59 ms**. All **25** normalized frames and **30** observable track checks met the scoped criteria. The new Case → Services pointer run recorded **66.6 ms** and failed; keyboard replay at 1280×1040 passed at **50 ms**. The accepted Home → Work pointer misses **133.3 ms / 83.3 ms** and keyboard pass **50 ms** remain documented. Native elapsed animation timing is **inconclusive**. All eight regression replay ZIPs retained their original M6 content plus the two notices. |
| License verification | Frank's [approval](../release/LICENSE-APPROVAL.md) and [license boundaries](../../LICENSING.md) are recorded. The plugin contains canonical Apache-2.0 text and the first-party notice, the scoped MIT scaffold text, original notices for its six MIT browser dependencies, and both original OFL notices. The example includes actual photo credits, preserved OFL and image-permission records, and the two scaffold notice files. There is no blanket license for customer designs or dependency code. |
| Distribution inspection | Checked file types/paths and collisions, assets/digests, prescribed permissions, dependency module inventory tied to exact JS hashes, and targeted text patterns for credential tokens/private keys, workstation paths, dev loads and other unexpected entries. No matching secret/path/dev findings. Default loopback origins are intentional. Frank and upstream attribution are intentional public notices; the example is synthetic. Both live npm audits reported **zero advisories**. These are bounded checks and do not establish complete application security. |

## Scope and publication boundary

[Supported, partial and unsupported capabilities](../release/SUPPORT.md) distinguish qualified mappings from general image cropping, custom anchors, inferred state and inaccessible metadata. AETHER remains partial and visibly marked; its specific warnings document unqualified behaviors without changing the supported output.

The [installation guide](../release/INSTALL.md), [quick-start](../release/QUICKSTART.md), [architecture](../architecture/ARCHITECTURE.md), [security guidance](../../SECURITY.md), and [release notes](../release/RELEASE-NOTES.md) are ready. The [exact GitHub commands](../release/PUBLICATION.md) include the tag, prepared description, complete asset set and planned About homepage/topics. They have **not** been run. The [local production preview](http://127.0.0.1:19071/) remains in the single dedicated Chrome tab; the temporary dev and author servers were stopped.

**Recommendation:** approve publication of these exact `v0.1.0` assets with the recorded scoped limitations. Stop at the final decision; do not upload release assets, publish a marketplace listing, or merge into `main` as part of qualification.
