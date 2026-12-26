# KINETIC stakeholder evidence

[Qualification and reproduction](../../../docs/handoffs/M4.5-ANIMATIONS-AND-TRANSITIONS.md) · [original installed-plugin ZIP](kinetic-react-project.zip) · [image credits](../assets/README.md) · [local preview](http://127.0.0.1:19063/)

| Evidence | Artifacts |
| --- | --- |
| Public Penpot API and authored design | [Motion probe](api-probe.json), [Light boards](light.json), [Dark boards](dark.json), [native delayed navigation](native-delay.json) |
| Installed export | [Plugin screenshot](plugin.png), [ZIP receipt](capture.json), [validated motion IR](motion.ir.json), [export manifest](export-manifest.json), [diagnostics](export-diagnostics.json), [source audit](generated-source-audit.json) |
| Editable motion source | [Player](generated-motion.ts), [navigation](generated-navigation.tsx), [routed pages](generated-routed-pages.tsx), [overlays](generated-overlays.tsx), [component reuse](component-manifest.json) |
| Timing and frame sequences | [Native clock and frame observations](native-motion.json), [position/opacity and timing comparisons](animation-comparison.json), [raw normalized-frame Pixelmatch values](normalized-frame-pixels.json), [native unpaused retry log](native-timing-retry.txt) |
| Settled visual comparison | [All 21 measurements](visual-comparison.json) and `penpot-*.png`, `native-*-settled.png`, `react-*.png` and `diff-*.png` |
| Lifecycle and reduced motion | [Native interruption](native-interruption.json), [original export behavior](lifecycle.json), [playback changes and listener cleanup](motion-lifecycle-supplement.json), [delayed-navigation replay](delay-checks.json), [final review tab](review-session.json) |
| Builds and regressions | [Live export](live-checks.txt), [clean install and build](install.txt), [root checks](root-checks.txt), [plugin build](plugin-build.txt), [seven affected controls](regressions/README.md) |

Filename suffixes `000`, `025`, `050`, `075` and `100` pair the native and React frames at each normalized clock (the last frame is 0.1 ms before completion). The frame measurements identify unobservable native tracks; their screenshots are retained as captured. The 1% criterion applies to the full settled rasters. ZIP SHA-256: `7c524c3f04ee5cb4d29889f751eb785490e2b42ab65f26d8877326295a8dcbb0`.
