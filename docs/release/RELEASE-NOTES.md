# Tessera first release — draft notes

**Internal candidate; public release not authorized.** Release version and channel are pending. Candidate baseline: `m6-accepted` (`5d98337b64f88c64ff14a4dd3ae28c7d5fbb8bbe`).

- Export supported Penpot boards and explicitly mapped responsive routes to editable React/TypeScript/CSS Modules and Vite. The app keeps local approved assets, structure, supported interactions and source-linked diagnostics; it runs without Penpot or inference.
- Qualified on self-hosted Penpot 2.20.0 and Chrome 159. The installation requests read-only content/library permission and browser downloads. M6 demonstrated cancellation/retry, two identical plugin downloads, clean install/build, 38 settled states, six journeys and 40 responsive checks. Eight regression ZIPs matched M5. See the [M6 handoff](../handoffs/M6-PACKAGED-QUALIFICATION.md).
- AETHER remains the immutable technical example. General image cropping, arbitrary font or raw SVG parity, inaccessible image semantics, custom anchors and cross-canvas navigation are limited. See [supported features and limits](SUPPORT.md) before export.
- The Home → Work pointer runs recorded gaps of 133.3 ms and 83.3 ms, above the 50 ms gate. The targeted keyboard replay passed at 50 ms. Native elapsed animation timing is inconclusive. These measurements are not a general cadence guarantee.

Start with [installation](INSTALL.md) and the [quick-start](QUICKSTART.md). The [licensing approval checklist](LICENSE-APPROVAL.md) describes the pending project and scaffold grants and artifact-specific notices. No grant or public distribution is made by these notes.
