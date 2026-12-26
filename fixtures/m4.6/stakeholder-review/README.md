# AETHER stakeholder evidence

The [M4.6.1 recovery](recovery/) records the targeted experiment, renderer traces, and final passing export. The [original failure evidence](recovery/baseline/) is preserved separately.

This is a synthetic studio design authored directly in Penpot. The [M4.6 handoff](../../../docs/handoffs/M4.6-INTEGRATED-QUALIFICATION.md) records measured results and any incomplete gates. Keep the [photo attribution and licenses](../assets/README.md) with redistributed screenshots and project archives.

- [`native/`](native/) contains source Penpot renders, Light and Dark public readbacks, viewer motion frames, and receipts for the native settled scenarios.
- [`export/`](export/) contains the unmodified installed-plugin project ZIP, capture and configuration records, integrated IR, diagnostics, source audit and baseline measurements.
- [`browser/`](browser/) contains React screenshots and unmasked pixel differences, feature geometry, six journeys, operational request/error checks, and settled and normalized motion comparisons. `initial/` preserves the original comparison reports and Dark Work diffs before the native viewer and mask-geometry rechecks.
- [`regressions/`](regressions/) records fresh compilation of the previous milestone controls and links their accepted live evidence.
