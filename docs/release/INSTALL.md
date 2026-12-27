# Install on self-hosted Penpot

The qualified combination is **self-hosted Penpot 2.20.0** and Chrome 159 on Linux. The plugin is read-only. Building the plugin or using an exported project requires **Node 22.12 or later within Node 22** and npm. Public distribution is pending approval; use the internal candidate for these instructions.

## Verified local setup

1. Prepare the entire extracted plugin folder: `manifest.json`, `plugin.js`, `index.html`, and `assets/` including the ZIP worker. Check the archive against the supplied `SHA256SUMS` before extracting it into a new directory. For an internal source build instead, check out `m6-accepted` in a clean checkout and run `npm ci` and `npm run build`; the output is `apps/plugin/dist/`.
2. With Penpot already running at `http://localhost:19001`, serve the extracted candidate using the repository's preview command from a checkout with `npm ci` completed:

   ```sh
   npm run preview --workspace @tessera/plugin -- --outDir /absolute/path/to/extracted-plugin
   ```

   For the default `apps/plugin/dist/`, `npm run preview` suffices. The verified install URL is `http://localhost:19003/manifest.json`. Use one listener at this port. If you already have the qualified local preview, reuse it.
3. In the Penpot workspace, open **Plugins → Plugins manager** and enter the manifest URL. When reinstalling a candidate, remove only the old Tessera entry for that URL first so consent is shown again. Verify the dialog lists reading file contents, reading libraries/assets, and starting file downloads. Allow and open **Tessera M2** (the current package's display name).
4. Select an authored board and follow the [quick-start](QUICKSTART.md). Capture checks the exact selection and host version. This does not install anything in the generated app or give the plugin write permissions.

## Self-hosted origins other than the verified local pair

The package embeds two exact browser-facing origins at build time. No paths, trailing slashes, wildcards or credentials in either value. The standard candidate is configured for the local pair. Rebuild for different values from the repository root:

```sh
npm ci
VITE_TESSERA_PENPOT_ORIGIN=https://penpot.example.test \
VITE_TESSERA_PLUGIN_ORIGIN=https://tessera.example.test \
npm run build
```

After distribution approval, serve the complete `apps/plugin/dist/` at the configured plugin origin root using your existing static server. Use compatible HTTPS origins, expose the exact Penpot origin in `Access-Control-Allow-Origin` on the plugin responses, preserve JavaScript MIME types (including the worker), and do not redirect package files to a sign-in page. Use the plugin's absolute `/manifest.json` URL in Penpot. These are configuration instructions; the M6 result does not qualify a different Penpot version, reverse proxy, or hosted origin pair. Repeat the installation and example export smoke check for the actual pair before distributing a custom build.

If the plugin stays disconnected, compare the exact origin including scheme, hostname and port; `localhost` and `127.0.0.1` are different origins. If ZIP creation fails, verify the hashed worker path exists and is served as JavaScript. Keep the complete package together when replacing an older build.
