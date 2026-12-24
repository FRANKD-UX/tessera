# M1 synthetic design

The live capture uses two explicitly selected design boards and leaves other page layers unselected. Recreate it in a disposable file on the local Penpot 2.20.0 instance:

1. Create a 320×180 board with a gray rectangle and a 16×16 PNG fill from [`source-image.png`](source-image.png). Use a flex board if reproducing the captured layout diagnostics. Put the image and rectangle inside the board, and optionally add a prototype interaction to the other board to exercise the interaction diagnostic.
2. Create another board (the recorded fixture is 298×180), and add `Tessera M0` in Penpot's bundled Source Sans Pro. Use `Board` as the label for both, or set the two custom labels in `TESSERA_BOARD_LABELS` separated by a comma.
3. Put an unselected ellipse outside both boards, named `Ellipse`, for the invalid-selection check. Leave the Layers panel visible. Save all edits before capture. The rest of the M0 synthetic page can stay unselected.

The original PNG is a flat red synthetic swatch; the live read verifies it byte for byte by SHA-256. File, page and shape IDs are assigned by the local Penpot instance and will differ when recreating the fixture. Repeat captures of the same selection are compared without stripping IDs.
