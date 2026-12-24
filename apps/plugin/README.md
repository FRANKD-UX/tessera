# Tessera M2 — local React export plugin

The production build targets **Penpot 2.20.0**. Use an existing local Penpot instance and a synthetic design. From the repository root:

```bash
npm ci
npm run build
npm run preview
```

Open the design in `http://localhost:19001`. Install `http://localhost:19003/manifest.json` from **Plugins → Plugins manager**. If the old Tessera M1 manifest is installed at that URL, remove that entry first so Penpot requests the new permissions. The consent dialog should list content read access and browser downloads.

1. Open **Tessera M2** and select exactly one authored board. If it uses the verified synthetic PNG, enable **Read Penpot-hosted PNG fills**.
2. Click **Capture selected boards**, review the export findings, and acknowledge any partial export.
3. Click **Build project ZIP**, then **Download project ZIP**. Extract it into a fresh directory and run `npm install` and `npm run dev` from the extracted project root. Use `npm run build` to type-check and build the application.

Use `localhost` consistently in the browser and the install URL. The bridge checks the exact Penpot origin. For different local URLs, set `VITE_TESSERA_PENPOT_ORIGIN` and `VITE_TESSERA_PLUGIN_ORIGIN` before building. Serve the resulting files at the configured plugin origin with CORS for the configured Penpot origin. Vite preview takes its allowed origin from `VITE_TESSERA_PENPOT_ORIGIN` and defaults to a loopback listener on port 19003. These values are public origins, never credentials. The build artifact is `apps/plugin/dist/` (`manifest.json`, `plugin.js`, `index.html` and hashed UI assets).

Multi-board capture and native snippets remain available for inspection; M2 exports only one board per ZIP. Export uses editable React layers and CSS Modules, with a fixed captured viewport. It packages only the qualified PNG and the bundled OFL Source Sans Pro Regular path. Unsupported or unverified features appear as source-linked findings. See the [M2 handoff](../../docs/handoffs/M2-STAKEHOLDER-REVIEW.md).
