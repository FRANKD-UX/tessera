# Tessera M1 — local capture plugin

The production build targets **Penpot 2.20.0**. Use an existing local Penpot instance and a synthetic design. From the repository root:

```bash
npm ci
npm run build
npm run preview
```

Open the design in `http://localhost:19001`. Install `http://localhost:19003/manifest.json` from **Plugins → Plugins manager**. The consent dialog should list content read access. Open **Tessera M1**, select one or more authored boards in the Layers panel, and click **Capture selected boards**. The panel lists the active selection, capture progress, source-linked diagnostics and the normalized IR. Enable the PNG and native evidence checkboxes to exercise those optional paths; native output is displayed as plain text. The panel reports assets by metadata, not by rendering them.

Use `localhost` consistently in the browser and the install URL. The bridge checks the exact Penpot origin. For different local URLs, set `VITE_TESSERA_PENPOT_ORIGIN` and `VITE_TESSERA_PLUGIN_ORIGIN` before building. Serve the resulting files at the configured plugin origin with CORS for the configured Penpot origin. Vite preview takes its allowed origin from `VITE_TESSERA_PENPOT_ORIGIN` and defaults to a loopback listener on port 19003. These values are public origins, never credentials. The build artifact is `apps/plugin/dist/` (`manifest.json`, `plugin.js`, `index.html` and hashed UI assets).

Select only top-level or disjoint nested boards. Nested overlap, the page root, a mixed shape/board selection and an empty selection do not start capture. M1 carries measured geometry, ordered hierarchy, solid fills and opt-in hosted PNGs, along with warnings for missing fidelity. It does not generate the standalone React application. See the [IR contract](../../docs/architecture/INTERMEDIATE-REPRESENTATION.md) and [handoff](../../docs/handoffs/M1-STAKEHOLDER-REVIEW.md).
