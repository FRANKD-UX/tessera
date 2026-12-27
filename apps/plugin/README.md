# Tessera — local React export plugin

The production build targets **Penpot 2.20.0**. Use an existing local Penpot instance and a synthetic design. From the repository root:

```bash
npm ci
npm run build
npm run preview
```

Open the design in `http://localhost:19001`. Install `http://localhost:19003/manifest.json` from **Plugins → Plugins manager**. When verifying a fresh install in the dedicated review profile, remove the old Tessera entry for that origin first so Penpot shows consent again. Check that it asks to read file contents and libraries/assets and to start downloads, then allow it. The current manifest lists the installed entry as **Tessera M2**.

1. Open **Tessera M2** and select the authored boards. For a single-view export select exactly one. For responsive or routed output, explicitly configure viewport boards, breakpoints and any included overlays after capture. Enable **Read Penpot-hosted image fills** if the export should include images.
2. Click **Capture selected boards**. For each different image you want to include, confirm ownership or redistribution permission. Review the export findings and acknowledge any partial export. Changing image permissions invalidates any previously prepared ZIP.
3. Click **Build project ZIP**, then **Download project ZIP**. Extract it into a fresh directory and run `npm install` and `npm run dev` from the extracted project root. Use `npm run build` to type-check and build the application.

Use `localhost` consistently in the browser and the install URL. The bridge checks the exact Penpot origin. For different local URLs, set `VITE_TESSERA_PENPOT_ORIGIN` and `VITE_TESSERA_PLUGIN_ORIGIN` before building. Serve the resulting files at the configured plugin origin with CORS for the configured Penpot origin. Vite preview takes its allowed origin from `VITE_TESSERA_PENPOT_ORIGIN` and defaults to a loopback listener on port 19003. These values are public origins, never credentials. The build artifact is `apps/plugin/dist/` (`manifest.json`, `plugin.js`, `index.html` and hashed UI assets).

Cancel capture from the board panel or cancel ZIP packaging while the worker is active. Cancellation or a failure leaves no new download. If Penpot reports that the selection changed, refresh and capture again. An already-started Penpot image read or synchronous native call may still finish internally; its late result is discarded.

The capture caps are 19 selected boards, 500 nodes, 64 descendant levels, 4 Mi UTF-16 code units of IR, 16 images (2 MiB each and 8 MiB total), and 16 Mi pixels per decoded image with a 16,384 px side limit. ZIP packaging accepts at most 2,048 files and 12 MiB of file content. Select fewer or smaller boards if you reach a limit. A local ZIP worker ships beside the iframe's other hashed assets; serve the complete `dist/` rather than copying only `plugin.js`.

The plugin packages validated, explicitly approved static PNG/JPEG bytes and checksum-pinned OFL catalog fonts. General crop metadata remains unavailable. Unsupported, unapproved, or unreadable images are reported. Supply required media attribution with redistributed files. The extracted project runs without Penpot or inference; after dependencies are installed, it needs only its local assets. Routed builds require the SPA fallback documented in their `HOSTING.md`. See the [qualified capability matrix](../../docs/testing/M4-CAPABILITY-AND-READINESS.md).

For local package qualification, build with a clean `npm ci`, archive the complete `apps/plugin/dist/`, and extract into a fresh directory. From the repository root, serve only that directory with `npm run preview --workspace @tessera/plugin -- --outDir /absolute/path/to/extracted-plugin` (stop the previous plugin preview first). This avoids substituting a development build for the package. The local setup does not grant public distribution rights; see [M6 licensing and distribution](../../docs/project/M6-LICENSING-DECISION.md).
