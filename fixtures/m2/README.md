# M2 synthetic design

The qualification fixture is a 400×300 white, clipped, freeform board named `Board` on a separate page. At 100% scale, author these children using Penpot's ordinary editing UI:

| Layer | Board-relative position (x, y) | Size | Authored appearance |
| --- | --- | --- | --- |
| `Rectangle` | (30, 85) | 150×80 | Solid `#B1B2B5` |
| `Tessera M2` | (30, 35) | 170×30 | `Tessera M2`, black, plain single line, Source Sans Pro Regular 14 px, line-height 1.2, letter spacing 0, left/top alignment |
| `source-image` | (242, 227) | 16×16 | Original [red synthetic PNG](../m1/source-image.png) at natural size, 100% opacity |

The source image is a generated solid red swatch; it contains no third-party material. Its SHA-256 is `e8eec0d4fd5e30636177b752c42f0809c112f3dea487abb6e805dcdf6b14f229`. Only this verified image and the [qualified OFL font](../../packages/exporter/assets/README.md) are included in this fixture's export. Use a separate disposable page to preserve the M1 fixtures. The capture preserves actual Penpot IDs, so recreated designs have different IDs and archive hashes; repeat downloads for the same capture are byte-identical.

See the [M2 handoff](../../docs/handoffs/M2-STAKEHOLDER-REVIEW.md) to reproduce the download, clean install, and visual comparison.
