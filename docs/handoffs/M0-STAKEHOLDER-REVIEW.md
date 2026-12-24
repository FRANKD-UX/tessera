# M0 stakeholder review — Penpot discovery and architecture

**Owner:** Frank · **Review branch:** `feature/m0-penpot-discovery` · **Gate:** Maintainer acceptance pending. M1 has not started.

## Recommendation

Build Tessera against the documented read-only Plugin API, with Penpot **2.20.0** as the first qualification target. Capture a versioned IR, then emit independent, editable React and CSS Modules through Tessera’s own deterministic compiler. Use native HTML/CSS for comparison and qualify native SVG bytes for isolated vector assets. Treat the export as partial if an acknowledged warning affects fidelity; block fatal exports. Use Apache-2.0 for Tessera-owned software and MIT for Tessera-owned scaffold shipped in exports, subject to rights-holder approval.

## Evidence and review artifacts

| Artifact | Answers |
| --- | --- |
| [Capability matrix](../discovery/M0-CAPABILITY-MATRIX.md) | Release-pinned declarations, implementation details, permissions, and runtime status per feature. |
| [Engine audit](../discovery/M0-PENPOT-ENGINE-AUDIT.md) | Native HTML/CSS/SVG call paths, Inspect differences and reuse limits. |
| [Licensing review](../discovery/M0-LICENSING-REVIEW.md) | Upstream MPL terms, examples/SDK licenses, output and asset rights, proposed licenses. |
| [Architecture](../architecture/ARCHITECTURE.md) and [IR v1](../architecture/INTERMEDIATE-REPRESENTATION.md) | Boundaries, deterministic lowering, validation, loss diagnostics and standalone ZIP contract. |
| [Visual fidelity strategy](../testing/VISUAL-FIDELITY-STRATEGY.md) | Fixture matrix and per-state pixel, geometry, timing and independence gates. |
| [Status](../STATUS.md) and [Decisions](../DECISIONS.md) | Milestone disposition and decisions awaiting maintainer review. |

The baseline is the [official release](https://github.com/penpot/penpot/releases/tag/2.20.0), at commit [`4651a5962ffe83925d775d1b80af4e702e9fab81`](https://github.com/penpot/penpot/commit/4651a5962ffe83925d775d1b80af4e702e9fab81). The installed host, API typings, source, and live probe results are different kinds of evidence; only a real read of an authored synthetic fixture establishes that the observed payload is available as expected.

### Host and self-hosting

The Linux x86-64 development host reported Node **22.23.4**, npm **10.9.9**, Docker Engine **29.5.2** and Compose **v5.1.4**, and Chrome **159.0.8154.107**. `command -v penpot`, targeted directory searches, and listing Docker containers, images, networks, and volumes by Penpot name found no pre-existing installation. The Docker daemon worked. The early disk snapshot had **25 GiB** available on the Docker filesystem and the memory snapshot showed **4.3 GiB available** out of **14 GiB**, with swap already nearly full. These are observed host conditions, not Penpot minimums.

The [official Docker guide](https://help.penpot.app/technical-guide/getting-started/docker/) and the [pinned Compose file](https://github.com/penpot/penpot/blob/4651a5962ffe83925d775d1b80af4e702e9fab81/docker/images/docker-compose.yaml) define frontend, backend, exporter, admin-console, MCP, PostgreSQL 15, Valkey 8.1 and optional mail capture. The published frontend definition depends on admin-console and MCP even though the probe does not use either capability. PostgreSQL and local file assets have separate named volumes; exporter also uses Valkey.

`docker compose -p tessera-m0 … up -d --wait --wait-timeout 180 penpot-frontend` started the seven required containers after extending the image-pull command timeout. The project ran with `PENPOT_VERSION=2.20.0`, frontend binding `127.0.0.1:19001:8080`, an instance URL of `http://localhost:19001`, a generated local secret, local registration, backend telemetry disabled, and mail capture omitted. `curl` returned **HTTP 200**; the page’s asset build marker was **`2.20.0-1796824323`**. `docker ps` verified healthy PostgreSQL and Valkey and no other host port published by this project. The seven containers were restarted by name after a host restart, preserving their volumes, and the frontend again returned HTTP 200. No paid or public infrastructure was used.

For reproduction, set `PENPOT_VERSION=2.20.0` explicitly (the pinned YAML's default differs from its tag). In a separate Compose override, replace the frontend `ports` list with the loopback binding above; override `PENPOT_PUBLIC_URI` on frontend, backend, exporter and admin-console. Supply the same randomly generated `PENPOT_SECRET_KEY` to backend, exporter and admin-console, keeping it outside Git. For the local test harness only, set `disable-secure-session-cookies disable-email-verification enable-registration enable-login-with-password` on frontend and backend; leave SMTP off and set `PENPOT_TELEMETRY_ENABLED=false` in backend. Use the separate `tessera-m0` project name, only start the frontend and its dependencies, and preserve other projects' volumes and services.

### Probe and checks

- Run the [read-only probe](../discovery/m0-probe/README.md) from `docs/discovery/m0-probe/`. The manifest and plugin UI are served on loopback; the comparator writes artifacts to a separate user-supplied local directory. Chrome needed an alternate temporary profile location when the default temporary filesystem hit a quota.
- **Live Penpot comparison:** A 320×180 board with a 74×50 rectangle at `(48,40)` relative to the board returned native HTML/CSS/SVG strings and native PNG/SVG bytes through the read-only plugin. A Chrome 159 render of the HTML and CSS matched the native Penpot PNG at **0/57,600 pixels** at a `0.1` threshold; decoded RGBA arrays were exactly equal. [Penpot reference](../discovery/m0-probe/evidence/reference.png) · [Chrome render](../discovery/m0-probe/evidence/native-html-css.png) · [Diff](../discovery/m0-probe/evidence/diff.png). Command: `CHROME_BIN=/usr/bin/google-chrome npm run compare -- <probe.zip> <private-evidence-dir>` (exit 0). The capture ZIP SHA-256 was `5ee82976d05297f8b55c30a8d496bbf53718efdca5f38ff1621a8bc4dc107ebd`; only the inspected board-only PNGs are published. This establishes basic native rendering, real host/UI binary delivery and download. It does not qualify fonts, media, grid, complex effects or behavior.
- **Flex + component + image:** The richer 320×180 fixture returned authored flex values, one component definition with main instance and associated shapes, and the original uploaded image bytes (identical SHA-256). The raw native render failed: **16,256/57,600 pixels differed (28.22%)**, the HTML repeated both children outside the board, and CSP rejected an instance-bound CSS image URL. Same comparison command (exit 1). [Reference](../discovery/m0-probe/evidence/flex-media-reference.png) · [Chrome render](../discovery/m0-probe/evidence/flex-media-native.png) · [Diff](../discovery/m0-probe/evidence/flex-media-diff.png). Capture ZIP SHA-256: `257e6107376bf16bd5830154410efa8f89b709d3c702315b9a5b17ca8fcaf80a`. Emitting from the IR should prevent duplicate nodes and map the image to its extracted local bytes.
- **Tokens, typography and interaction:** A live read preserved the alias `{surface}` and its active resolved color `#335577`, basic styled text and its first range, and native font-face CSS with an instance-bound URL. Click navigation returned the expected board ID and a `300 ms`, `linear` dissolve. This was metadata verification; playback timing remains open. The [matrix](../discovery/M0-CAPABILITY-MATRIX.md#local-runtime-observations-and-browser-tooling-checks) separates pending fixtures from source-level gaps, including the absence of an authored override map and the mismatched overlay anchor field.
- `npm ci --ignore-scripts`, `node --check` for the three JS entry points and `npm audit --omit=dev --audit-level=moderate` succeeded; audit reported zero findings. This covers the M0 utility only. No Tessera compiler or generated app exists to lint, typecheck or build.
- The ZIP bridge smoke test downloaded and verified two entries using a synthetic parent in Chrome. The comparison harness measured `0/256` changed pixels for matching PNG/HTML input and `256/256` for a deliberate color mismatch, with exit 1 on the mismatch. Neither counts as a Penpot qualification result.

## Open decisions and gate criteria

1. Accept the API-only architecture and select the Penpot version to qualify. The release source exposes strong structured data and native asset entry points, but does not prove all authored values are observable or equivalent to browser CSS. Approve supported subsets and diagnostics explicitly if live tests find core gaps. Do not recover missing fields via private APIs.
2. Decide how to handle inaccessible component override provenance, unavailable or unlicensed fonts, and unsupported prototype/animation semantics. Use a resolved instance only as an acknowledged visual fallback when identity cannot be proven. Keep font substitution visible, and preserve access to boards through explicit links or a labeled preview index, without inventing behavior.
3. Approve the proposed licenses and confirm rights for Tessera-owned contributions and exported scaffolding. Carry per-asset permissions and required notices. Review any future upstream implementation reuse independently.
4. Approve initial visual targets from the spec: up to **1%** differing pixels per state with threshold **0.1**, key geometry within **2 CSS px**, authored durations within **±50 ms**. Readiness for M1 depends on live evidence and disposition of inaccessible core capabilities; a docs branch is not acceptance.

### Recommended M1 scope, after approval

Build the versioned, installable read-only adapter around one qualified host version. Capture a selected synthetic board with stable parent/child IDs, explicit shape order, basic geometry and paint, and field-level diagnostics. Store the native markup/style/font outputs as optional evidence and test a single approved local asset path. Add IR validation and a live fixture snapshot before claiming anything about components, tokens, or behavior beyond the M0 evidence. Leave production React/Vite ZIP generation to M2. A good first case uses explicit board dimensions, uncomplicated paint and a redistributable font or a text-free reference; it should never depend on copying a whole board as SVG.

## Estimated implementation effort

From the [specification estimates](../ENGINEERING-SPEC.md#7-milestones-and-acceptance-gates), conditional on qualifying the public API and agreeing on fallback scope:

| Work after M0 | Engineering hours | Exit criterion |
| --- | ---: | --- |
| M1–M2 | 8–16 | Real board capture and first editable, runnable stand-alone ZIP. |
| M3–M4 | 16–32 | Design fidelity, layouts, explicit responsive mappings, supported interactions and motion. |
| M5–M6 | 8–16 | Hardening and qualification of the packaged plugin and exported app. |
| **Remaining implementation** | **32–64** | Excludes investigation of a materially different architecture and any unresolved M0 qualification. |

Budget additional M0 time if coverage has to be confirmed in both renderers or the host does not start. Estimates are planning ranges, not a release commitment.
