# VELORA stakeholder evidence

[Qualification and reproduction](../../../docs/handoffs/M4.4-INTERACTIONS-AND-OVERLAYS.md) · [unmodified React ZIP](velora-react-project.zip) · [photograph credits](../assets/README.md) · [local review](http://127.0.0.1:19056/)

| Evidence | Artifacts |
| --- | --- |
| Penpot public API | [Overlay action probe](api-probe.json), [copied descendant readback](read-probe-copy.json), [native placement probe](native-anchor-probe.json) |
| Authored source | [Light boards and scoped actions](light.json), [Dark boards and scoped actions](dark.json), [native open positions, stacking and backdrop samples](open-native.json) |
| Installed read-only export | [Plugin screenshot](plugin.png), [actual capture and ZIP checksum](capture.json), [validated interaction IR](interaction.ir.json), [manifest](export-manifest.json), [diagnostics](export-diagnostics.json) |
| Editable React | [Generated overlay runtime](generated-overlays.tsx), [generated overlay canvases](generated-overlay-boards.tsx), [shared components](component-manifest.json), [source and asset audit](generated-source-audit.json) |
| Browser behavior | [Functional, keyboard, focus, listener and responsive results](browser-interactions.json), [build and live run](live-checks.txt) |
| Visual parity | [Full numerical comparisons](visual-comparison.json); `penpot-*.png`, `react-*.png`, `diff-*.png` for each measured state |
| Regression and release | [Fresh affected paths](regressions/README.md), [package build](plugin-build.txt), [root checks](root-checks.txt), [original local review](review-session.json) |

Closed state image suffixes specify page, viewport and theme. `open-*` images are captures of Light prototype states with the named overlay open. `open-nested` contains the image preview and its size guide. Pixelmatch uses threshold `0.1` with anti-aliasing included; the full reference raster participates in each comparison.
