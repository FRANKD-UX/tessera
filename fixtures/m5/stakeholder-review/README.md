# M5 stakeholder evidence

See the [qualification handoff](../../../docs/handoffs/M5-HARDENING.md) and [gates](../../../docs/specifications/M5-HARDENING.md). These results cover the installed read-only Penpot plugin and immutable standalone AETHER app; they do not attest public release licensing.

- [`browser/`](browser/) contains recovery screenshots and receipts, fresh AETHER comparison metrics and sample images/diffs, responsive journeys, runtime request checks and the integrated gate receipt. Native rasters are unchanged from [M4.6](../../m4.6/stakeholder-review/native/).
- [`audit/`](audit/) contains the two live npm audit reports and pinned package/notice inventory. The reports do not imply rights to redistribute Tessera itself or third-party media.
- [`build/`](build/) contains the source checks, install/build logs, read-only manifest, package checksums and proof that the current local preview serves the same production build.
- [`timezones.json`](timezones.json) records byte-identical ZIP replays across three time zones. [`regressions.json`](regressions.json) records the eight byte-identical replays against M4.6.
- The two actual M5 downloads matched the [accepted ZIP](../../m4.6/stakeholder-review/recovery/final/aether-react-project.zip) byte-for-byte. No generated source edit or replacement raster was used.
