# M6 — Packaged qualification

**Technical gates passed; awaiting owner acceptance. Public distribution remains pending licensing clearance.** [AETHER preview](http://127.0.0.1:19071/) runs from the fresh M6 export in the dedicated Chrome tab. The packaged plugin is served on loopback only. Release branch: `feature/m6-packaged-qualification`.

[M5 technical acceptance](M5-ACCEPTANCE.md) is pinned by `m5-accepted` at `c8da48c35cb16ebd6663c9e9d12310a7dd8827ce`, the source of the qualified package. Both prior acceptance tags and their evidence are preserved. The [M6 gates](../specifications/M6-PACKAGED-QUALIFICATION.md) follow the original Tessera specification and roadmap. M6 adds package qualification and installation/usage documentation; production source, permissions and dependency locks are unchanged from M5.

## Measured results

| Gate | Result |
|---|---|
| Clean package | From a detached clean `m5-accepted` checkout: `npm ci`, lint, strict typecheck, **57 tests**, and two production builds passed. All six packaged files matched the M5 hashes; the two local TARs matched byte-for-byte. TAR SHA-256: `da8b4fd51555c8a12d026180d55b1bf1f981aae378b42b5c074703f0480c7863`. The local server served all six extracted paths with the same hashes and exact Penpot CORS origin. |
| Real installation | Removed the existing Tessera entry and freshly installed the extracted package from `http://localhost:19003/manifest.json` in the dedicated Chrome tab on self-hosted Penpot **2.20.0**. The [consent receipt](../../fixtures/m6/stakeholder-review/browser/installation.json) records the three displayed scopes: read file contents, read libraries/assets, start file downloads. Manifest permissions are exactly `content:read`, `library:read`, `allow:downloads`. |
| Capture and recovery | Existing AETHER source: 19 explicit boards, 313 nodes, 16 approved image fills, five logical routes, three viewport compositions, and four overlays. Capture cancellation, pending-worker cancellation and worker load failure exposed no stale result or download; retry succeeded. These checks exercise real UI and the shipped worker, including startup cancellation; they do not claim to have stopped a synchronous Penpot call already in flight. |
| Independent ZIP and runtimes | Two actual plugin downloads matched each other and the [accepted AETHER ZIP](../../fixtures/m4.6/stakeholder-review/recovery/final/aether-react-project.zip), SHA-256 `6a14947d7394038450f20f9bb7a85326f418a9d91b0b99813e46ffa88d2a01ea`. Replays in UTC, Pacific/Kiritimati and Pacific/Honolulu matched too. Separate clean `npm install` and `npm ci` extractions passed, along with strict TypeScript, dev, production build and preview. The source audit verified 52 unchanged files, 31 addressed reusable component calls and 17 local asset checks. Browser requests were restricted to the current local application origin; no Penpot or inference runtime dependency, unauthorized requests, or unexpected browser errors were observed. |
| Visual and behavior | **38/38** settled states passed against the unchanged native references, including the previously independently verified Dark Work viewer references. Worst pixel difference **0.934%** (threshold 0.1, AA included); worst geometry **0.189 CSS px**. **Six** journeys and **40** responsive checks passed, including history, deep links, overlays, keyboard focus, reduced motion, interruption and resize cleanup. |
| Motion | All **seven** generated motion cases passed across the integrated run and targeted cadence recheck. Worst accepted elapsed delta **27.89 ms**, maximum observed gap **50 ms**. All 25 normalized frames and 30 observable track measurements met the existing position/opacity criteria. The initial pointer-triggered Home → Work run missed cadence with a 133.3 ms gap; a targeted pointer recheck still reached 83.3 ms. With no tracing, a preloaded destination and keyboard activation at 1280×1040, the unchanged route dissolve passed at 50 ms and 4.11 ms elapsed delta. Both failing logs are retained. This is scoped evidence; native elapsed timing remains **inconclusive**, and the native outgoing dissolve surface remains unobservable where documented. |
| Targeted controls | All eight fresh replay ZIP checksums match M5 (KINETIC, VELORA, MERIDIAN, MONOGRAPH, ATLAS, VERTEX, FORMA, and M2). Reuse their existing visual/behavior evidence because emitted source and archive bytes are identical. AETHER was rerun fresh through the packaged plugin. |
| Dependency audit | Live `npm audit --json --fetch-retries=0` against both the clean tool install and fresh extracted app reported **zero advisories**. Node v22.23.4, npm 10.9.9, Chrome 159.0.8154.112. No package or lockfile change. |

## Qualified capabilities and limits

The editable React/TypeScript/CSS Modules result exercises local licensed typography, approved rasters, authored vectors and supported effects, reusable components and tokens, native layouts and responsive mapping, and supported navigation, overlays and animation. The [capability matrix](../testing/M4-CAPABILITY-AND-READINESS.md) and [original accepted evidence](../../fixtures/m4.6/stakeholder-review/) remain the scope boundary.

The export retains an explicit partial marker and source-linked findings for unresolved nested badge counterpart identity, unavailable general crop and image semantics, and unavailable raw affine transforms. Custom overlay anchor, unsupported action/animation and cross-canvas cases stay limited as documented. The result does not establish native timing parity or compatibility beyond the tested environment. The hash-identical package still reports the existing Vite size warning. Asset and font notices remain part of the reviewed artifact; they do not grant rights to the tool or scaffold.

## Review and release decision

[Evidence and screenshots](../../fixtures/m6/stakeholder-review/) are published. The packaged plugin TAR itself remains local. The [licensing decision brief](../project/M6-LICENSING-DECISION.md) identifies the exact pending approval categories and options. Recommend **Apache-2.0 for independently authored Tessera tool code and a separately scoped MIT grant for Tessera-owned scaffold/helpers**, subject to explicit rights-holder confirmation. MIT/MIT and MPL-2.0/MIT are alternatives with different patent and source-disclosure terms. No license was selected or applied.

**Recommended next action:** accept the M6 technical evidence and separately confirm ownership, tool/scaffold grants, and artifact-specific notices. Apply the approved terms in a release-preparation change, rebuild and audit the affected artifacts, and obtain release authorization before any public distribution or merge.

## Reproduction

From a clean checkout at `m5-accepted`, run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm audit --json --fetch-retries=0`, and `npm run build`. Archive and verify the full `apps/plugin/dist/`, including the worker and UI assets:

```sh
tar --format=ustar --sort=name --mtime='2000-01-01 00:00Z' --owner=0 --group=0 --numeric-owner \
  -cf "$WORK/tessera-plugin.tar" -C apps/plugin/dist .
mkdir -p "$WORK/packaged"
tar -xf "$WORK/tessera-plugin.tar" -C "$WORK/packaged"
npm run preview --workspace @tessera/plugin -- --outDir "$WORK/packaged"
```

Use the [existing AETHER capture and staging commands](M4.6-INTEGRATED-QUALIFICATION.md#reproduction) from this qualification branch with the established single CDP tab. Select existing boards; enable `TESSERA_REINSTALL_PLUGIN=1 TESSERA_VERIFY_RECOVERY=1` for the installed export. Run `bash tests/e2e/aether-stage.sh` with a fresh stage path and run `npm audit --json --fetch-retries=0` inside the `npm ci` extraction. Serve dev on 19070 and the fresh production preview on 19071. Run `TESSERA_AETHER_PORT_BASE=19070 node tests/e2e/aether-qualify.mjs` with the saved native references and `TESSERA_NATIVE_DARK_WORK_DIR` pointing to the preserved Dark Work viewer evidence. The motion-only recheck uses `TESSERA_RECHECK=1 TESSERA_RECHECK_KEYBOARD=1`; it retains all original gates and reuses passing visual/normalized receipts for the same ZIP SHA. See the [stakeholder bundle](../../fixtures/m6/stakeholder-review/) for commands, hashes and output.
