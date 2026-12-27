# Quick-start: Penpot board to running React project

1. [Install Tessera on self-hosted Penpot](INSTALL.md). In an existing design, select **one authored board** for a first run. For a responsive or multi-page project, select the related boards and explicitly configure viewport mappings, route paths and any qualified overlays. See [supported features and limits](SUPPORT.md).
2. Open **Tessera** and choose **Capture selected boards**. Enable image capture only if needed, and attest rights separately for each included image. Check the diagnostics: a blocking finding prevents a download, and a partial export requires explicit acknowledgment. If the selection changed, capture again.
3. Build and download the ZIP. Extract into a **new** directory, then run these commands from the extracted project root with Node 22.12+ on the Node 22 line:

   ```sh
   npm ci
   npm run dev
   ```

   Open the displayed local URL. Edit the React/TypeScript source and CSS Modules in `src/`; check `export-manifest.json` for mappings and `export-diagnostics.json` for the export's limits.
4. Run `npm run build` and `npm run preview` for a production smoke check. Routed projects include `HOSTING.md`; test a deep link and refresh. The generated app runs without Penpot or inference. Keep the ZIP, checksum and licensing/attribution notices before making changes. Re-export to a separate directory and review a diff rather than replacing edits in place.

The release example bundle contains `aether-react-project.zip` and specific photo credits. Its partial findings remain in the ZIP. The [accepted M6 reference ZIP](../../fixtures/m4.6/stakeholder-review/recovery/final/aether-react-project.zip) is preserved independently. Read `licenses/tessera-scaffold-scope.txt` in a fresh export: the MIT scaffold grant does not license user design material or third-party assets.
