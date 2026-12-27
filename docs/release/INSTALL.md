# Install on self-hosted Penpot

The qualified combination is **self-hosted Penpot 2.20.0** and Chrome 159 on Linux. The plugin is read-only. Building the plugin or using an exported project requires **Node 22.12 or later within Node 22** and npm. Keep the license files and notices with the `tessera-plugin-0.1.0.tar` distribution.

## Verified local setup

1. Check the archive against `SHA256SUMS` and extract it into a new directory. Use the entire packaged folder (`manifest.json`, `plugin.js`, `index.html`, `assets/` including the ZIP worker, and notices). For a source build, use the release's source commit from `BUILD-PROVENANCE.json`, run `npm ci` and `npm run build`; browser files are under `apps/plugin/dist/`. To produce the distributable TAR with its notices from a clean checkout, run `node scripts/package-plugin.mjs /absolute/path/to/new-output-directory` after `npm ci`.
2. With Penpot already running at `http://localhost:19001`, serve the extracted candidate using the repository's preview command from a checkout with `npm ci` completed:

   ```sh
   npm run preview --workspace @tessera/plugin -- --outDir /absolute/path/to/extracted-plugin
   ```

   For the default `apps/plugin/dist/`, `npm run preview` suffices. The verified install URL is `http://localhost:19003/manifest.json`. Use one listener at this port. If you already have the qualified local preview, reuse it.
3. In the Penpot workspace, open **Plugins → Plugins manager** and enter the manifest URL. When reinstalling, remove only the old Tessera entry for that URL first so consent is shown again (earlier candidates used **Tessera M2**). Verify the dialog lists reading file contents, reading libraries/assets, and starting file downloads. Allow and open **Tessera**.
4. Select an authored board and follow the [quick-start](QUICKSTART.md). Capture checks the exact selection and host version. This does not install anything in the generated app or give the plugin write permissions.

## Self-hosted origins other than the verified local pair

The package embeds two exact browser-facing origins at build time. No paths, trailing slashes, wildcards or credentials in either value. The standard candidate is configured for the local pair. Rebuild for different values from the repository root:

```sh
npm ci
VITE_TESSERA_PENPOT_ORIGIN=https://penpot.example.test \
VITE_TESSERA_PLUGIN_ORIGIN=https://tessera.example.test \
npm run build
```

Serve the complete `apps/plugin/dist/` at the configured plugin origin root using your existing static server and carry the applicable notices alongside it. Use compatible HTTPS origins, expose the exact Penpot origin in `Access-Control-Allow-Origin` on the plugin responses, preserve JavaScript MIME types (including the worker), and do not redirect package files to a sign-in page. Use `Cache-Control: no-store` for `manifest.json`, `index.html` and `plugin.js`, and avoid using fixed archive timestamps as validators for these entry files. Hashed asset paths can be cached separately; switch the complete package together. Use the plugin's absolute `/manifest.json` URL in Penpot. The loopback qualification does not qualify a different Penpot version, reverse proxy, or hosted origin pair. Repeat the installation and example export smoke check for your actual pair before distributing a custom build.

If the plugin stays disconnected, compare the exact origin including scheme, hostname and port; `localhost` and `127.0.0.1` are different origins. If the panel is blank after upgrading, check whether the browser is requesting an obsolete asset hash from cached HTML; verify the entry-file policy and retry with a refreshed cache. If ZIP creation fails, verify the hashed worker path exists and is served as JavaScript.
