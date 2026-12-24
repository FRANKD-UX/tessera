# ALTO — M3.1 travel landing page review

**Stakeholder review only.** This uses the unchanged [M3.1 implementation and qualification baseline](../../../docs/handoffs/M3.1-ASSET-FIDELITY.md), `83f9c639757ffa8f52b364105fa97c4eef28d9ff`. It does not record acceptance or begin M3.2.

The synthetic 880×620 landing page was authored in Penpot 2.20.0. It uses editable Source Sans Pro Regular text, flat fills, rectangular photo placements, and a shared ivory, pine and copper palette. The navigation and calls to action are visual layers; M3.1 does not export interaction behavior. Each photograph was prepared to the placement's aspect ratio before import. The export does not infer crop settings from the design.

## Photo credits and redistribution terms

The four photos were sourced from Wikimedia Commons and credited in the authored page. The table credits the original works and licenses the corresponding adapted image files under the original licenses. Adaptations were oriented, cropped, resized and encoded again as JPEG with private metadata omitted. Embedded profiles, where present, were converted to sRGB. These terms apply to the individual photographs, including the corresponding images embedded in the archive and shown in the screenshots. Keep this attribution notice with redistributed copies; no new license is assigned to the application code here.

| Placement | Source photograph and creator | License | Packaged JPEG SHA-256 |
| --- | --- | --- | --- |
| Hero, 808×260 | [Dolomites.jpg](https://commons.wikimedia.org/wiki/File:Dolomites.jpg) — Mona Hassan Abo-Abda | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | `fb64a9ecac62488883aa3bcb55a6bc8c8e03c682b81c4a0080e6f490273f8c11` |
| Lago di Braies, 248×130 | [Braies Sunrise.jpg](https://commons.wikimedia.org/wiki/File:Braies_Sunrise.jpg) — Walter799 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | `1cc63dd4c6c0dacba7f68a05c4add2fc60e8f77b7b760f289b41ac39078bdcea` |
| Tre Cime, 248×140 | [Tre cime di Lavaredo.jpg](https://commons.wikimedia.org/wiki/File:Tre_cime_di_Lavaredo.jpg) — Daniele Bonaldo | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | `9a0dded020b6541ddfea5d4229545b6444e25ad4d2012611c1209b08f5ae967d` |
| Val Gardena, 248×120 | [Val Gardena.jpg](https://commons.wikimedia.org/wiki/File:Val_Gardena.jpg) — Dmitry A. Mottl | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | `acc7b4f22eed9b16d9eea67cd6866cef20d872cc00cb6cd063767e6e3e2e5a62` |

## Review procedure

1. Build and serve the [plugin](../../../apps/plugin/README.md) on localhost. With the synthetic board selected, enable **Read Penpot-hosted image fills** and capture it. Choose **I have permission to redistribute it** for each of the four photographs. Review and acknowledge the findings, then build and download the project ZIP through the plugin.
2. Capture the same Penpot board at 1× using the [read-only reference probe](../../../docs/discovery/m0-probe/README.md). The reference is the original board rendering, not input to the exported React page.
3. Extract `alto-travel-tessera-export.zip` into an empty directory and run `npm install`, `npm run dev`, and `npm run build`. Open the development URL in Chrome. Keep the original design and the completed plugin export in separate Penpot tabs. No generated source was edited.
4. After local fonts and photos load, capture just the 880×620 board region at 1×. Compare the matching-size Penpot and Chrome images with Pixelmatch at threshold `0.1`, antialiasing included, without masks. Check the generated layer boxes against captured Penpot coordinates and the editable text baselines against the native SVG baseline measurements. The plugin screenshots use the iframe's own dimensions and are not part of pixel comparison.

## Review results

| Check | Measured result | Existing gate |
| --- | ---: | ---: |
| Pixel difference | **2,809 / 545,600 (0.515%)** | ≤1% |
| Maximum key geometry deviation | **0 CSS px to measurement precision** (`1.14e-13` CSS px raw) across the captured layer boxes and 20 text baselines | ≤2 CSS px |

Both gates pass for this fixture. Remaining visible differences are primarily at glyph edges. The four approved local JPEGs were present, matched their prepared bytes, and decoded at their authored intrinsic dimensions. The exported text is editable. The archive remains marked partial: the token catalog is unread, generic image-crop metadata is unavailable, and image fills have decorative semantics. These findings do not qualify arbitrary crops, responsive layouts or prototype interactions.

Clean extraction, `npm install`, `npm run dev`, and `npm run build` (TypeScript then Vite) succeeded with Node 22.23.4, npm 10.9.9, and Chrome 159.0.8154.112. The application was not edited after the plugin download. ZIP SHA-256: `b3d6e492f7bed4af7ea0dbe3b915070dfaf68cea28cd621cc7cbc3033646036b`.

- [Original Penpot reference](01-penpot-original.png) · [Generated Chrome render](03-generated-react.png) · [Pixel diff](04-visual-diff.png) · [Comparison metrics](visual-comparison.json)
- [Completed Tessera export](02-tessera-export.png) · [Expanded diagnostics excerpt](02b-tessera-diagnostics.png) · [Actual plugin ZIP](alto-travel-tessera-export.zip)

Published evidence excludes browser profiles, local workspaces and service logs. The exported image files and archive notices were checked against the credits above.
