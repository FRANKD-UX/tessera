# Tessera board export

**Partial export.** Review the source-linked findings in `export-diagnostics.json`.

Use Node 22.12 or newer within Node 22.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. Use `npm run build` to type-check and build, and `npm run preview` to serve the production build locally.

The board is editable in `src/pages/` and `src/components/`, with CSS Modules in `src/styles/`. Its captured viewport uses fixed pixels. Images and fonts, when included, are local and have notices under `licenses/`. See `export-manifest.json` for source mappings and supported features.
