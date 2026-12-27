# Tessera 0.1.0 distribution evidence

See the [qualification handoff](../../../docs/handoffs/FIRST-DISTRIBUTION-QUALIFICATION.md) and [installation guide](../../../docs/release/INSTALL.md). This directory publishes review evidence, not the distributable TARs or a GitHub Release.

- [`SHA256SUMS`](SHA256SUMS) pins the staged plugin and AETHER distribution TARs. The inner export and reference hashes are in [artifact inspection](audit/artifact-inspection.json).
- [`build/`](build/) records package provenance, installation/build, old-cache revalidation and fresh build byte comparison. [`audit/`](audit/) holds the bounded artifact inspection, exact-bundle license inventory, example check and live dependency audits.
- [`browser/`](browser/) includes real Penpot consent, recovery and sample screenshots/diffs, all 38 settled metrics, animation measurements and the [final gates](browser/gates.json). The separate [AETHER photo credits](../../m4.6/assets/README.md) apply to the screenshots and example.
- [`prior-attempts/`](prior-attempts/) preserves the first stale-asset installation failure and the initial Case → Services cadence miss. [Earlier M6 motion evidence](../../m6/stakeholder-review/timing-history/) remains unchanged, including both Home → Work pointer misses. Native elapsed timing remains inconclusive.
- [`regressions.json`](regressions.json) records exact file-level comparisons for all eight replay ZIPs: unchanged original entries and two new scaffold notices.
