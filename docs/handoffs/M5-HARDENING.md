# M5 — Hardening qualification

**Technical gates passed; awaiting stakeholder acceptance.** Branch: `feature/m5-hardening`. [M4.6 acceptance](M4.6-ACCEPTANCE.md) pins the unchanged export and original/corrective evidence at `m4.6-accepted`. The [M5 gates](../specifications/M5-HARDENING.md) come from the Tessera engineering spec and roadmap. Review build: [AETHER on loopback](http://127.0.0.1:19071/), one dedicated Chrome tab.

## What changed

1. [`adef151`](https://github.com/FRANKD-UX/tessera/commit/adef151) checks top-level IR counts before schema traversal, independently bounds direct exporter attachment batches, and rejects unsafe path segments, case-colliding directories and file/directory conflicts before archive creation. Archive bounds are 2,048 file entries (plus four directory records) and 12 MiB of uncompressed file contents. Existing generated paths, normalized data and deterministic DOS timestamps are unchanged.
2. [`139da24`](https://github.com/FRANKD-UX/tessera/commit/139da24) binds UI result validation to the active selection/job, discards cancellation/stale or duplicate results during asynchronous decode, and moves archive assembly into a cancellable worker loaded from the packaged plugin origin. Error, cancel, and unmount terminate the worker. The download appears only after a matching job sends a complete ZIP; previous object URLs are revoked. Penpot image reads and synchronous host API calls cannot always be interrupted internally; their results are discarded after cancellation.
3. Boundary tests cover malformed IR, unsupported CSS/SVG/URL input, path collisions, attachment and archive limits, node-ceiling capture, stale scope and retry, and exact bridge origin/source checks. Installed-plugin tests exercise capture cancellation, cancelling a pending worker, worker-load failure, and successful retries/downloads. The live cancellation test deliberately holds the worker startup request; it does not claim to have paused CPU assembly mid-instruction.

## Qualification results

| Gate | Observed result |
|---|---|
| Tooling | `npm run lint`, `npm run typecheck`, `npm test` (57 tests), `npm run build`, `git diff --check` passed. Node v22.23.4, npm 10.9.9, Penpot 2.20.0, Chrome 159.0.8154.112. The UI build retains the existing Vite large-chunk warning. |
| Installed bridge and ZIP | Read-only permissions remained `content:read`, `library:read`, `allow:downloads`. Capture covered 19 boards, 313 nodes and 16 approved images on the existing design. Cancelled capture produced no IR; cancelled/failed worker loads exposed no download; the next build succeeded. |
| Determinism | Two actual downloads matched the accepted M4.6 ZIP byte-for-byte: `6a14947d7394038450f20f9bb7a85326f418a9d91b0b99813e46ffa88d2a01ea`. Fresh compiler replay in UTC, Pacific/Kiritimati and Pacific/Honolulu matched those bytes. The [original download](../../fixtures/m4.6/stakeholder-review/recovery/final/aether-react-project.zip) is therefore the M5 review artifact as well. |
| Unchanged app | Separate fresh `npm install` and `npm ci`, strict TypeScript and source audit, dev and production build passed. Fresh production build files matched the running preview file-for-file. Zero unexpected browser errors or unauthorized runtime requests. |
| Visual, responsive and behavior | 38/38 settled states passed; worst pixel difference **0.934%** at threshold 0.1 with antialiasing included; worst geometry **0.189 CSS px**. Six journeys and 40 responsive width checks passed. All seven generated animation cases passed; worst elapsed delta **46.94 ms**, maximum frame gap **50 ms**. Native elapsed timing remains **inconclusive**. |
| Affected controls | All eight recompiled ZIPs (KINETIC, VELORA, MERIDIAN, MONOGRAPH, ATLAS, VERTEX, FORMA and M2) matched their M4.6 replay ZIPs. Their already accepted browser and native evidence remains applicable, since no emitted runtime or source bytes changed. AETHER was rerun live through the newly packaged plugin. |
| Dependencies | Live registry `npm audit --json --fetch-retries=0` passed for the installed repository and fresh extracted app; both reports recorded **zero advisories**. No dependencies, permissions or lockfile entries were added. |

## License and distribution disposition

The [lock/install notice inventory](../../fixtures/m5/stakeholder-review/audit/licenses.json) records pinned versions, declared licenses and local notice files, including optional platform packages. The local `@penpot/plugin-types` 1.7.0 license is MPL-2.0 (file SHA-256 `5f6ffaee9f6b91edeceb058d3a37279c64406c7d2685d9d5fb1903d7f04e9288`); it is used for declarations only. `lightningcss` and platform bindings are build tools, not copied into the editable ZIP. React and React DOM in the generated production app are MIT dependencies; dependency installation and production distribution remain distinct. The [source audit](../../fixtures/m5/stakeholder-review/browser/generated-source-audit.json) verifies bundled font notices and image digests; AETHER's [photo attribution](../../fixtures/m4.6/assets/README.md) accompanies the stakeholder artifacts. File read access does not grant redistribution rights.

The M0 proposed project/scaffold licenses were **not granted by M4.6 acceptance**. The rights holder must confirm the notices and grant before public plugin distribution. M5 qualifies the hardening and documents that release blocker; it is not a public release or M6 acceptance.

## Reproduce

Use the existing AETHER workspace and [M4.6 capture/staging instructions](M4.6-INTEGRATED-QUALIFICATION.md#reproduction), selecting its existing boards. For M5 set `TESSERA_VERIFY_RECOVERY=1` when running `node tests/e2e/aether-export.mjs`. Use the complete production `dist/` at the plugin's configured origin. Set `TESSERA_AETHER_PORT_BASE=19070` for `aether-qualify.mjs` if dev uses 19070 and the checksum-matched preview uses 19071; point `TESSERA_NATIVE_DARK_WORK_DIR` at the preserved native Dark Work viewer evidence. For a byte replay run `TZ=<zone> node tests/e2e/recompile-capture.mjs <integrated.ir.json> <actual.zip> <output.zip>` and `cmp` against the installed download.

[Screenshots, verification commands and machine-readable evidence](../../fixtures/m5/stakeholder-review/) are published with this handoff. Stop for stakeholder review; no merge into `main`.
