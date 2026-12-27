# Tessera 0.1.0

Tessera converts supported Penpot boards into editable standalone React and TypeScript projects. The installable package uses read-only file/library permissions and browser downloads. The exported app uses CSS Modules, Vite and local approved assets; it does not require Penpot or AI inference at runtime.

- **Install:** verify `SHA256SUMS`, extract `tessera-plugin-0.1.0.tar`, and follow the [self-hosted Penpot guide](https://github.com/FRANKD-UX/tessera/blob/v0.1.0/docs/release/INSTALL.md). The verified host is Penpot 2.20.0 with Chrome 159 on Linux.
- **Try AETHER:** `tessera-aether-0.1.0.tar` contains the standalone project ZIP, its checksum and photo credits. See the [quick-start](https://github.com/FRANKD-UX/tessera/blob/v0.1.0/docs/release/QUICKSTART.md).
- **Licensing:** [Apache-2.0 tool code and separately scoped MIT scaffold](https://github.com/FRANKD-UX/tessera/blob/v0.1.0/LICENSING.md). Third-party and user-created material retain separate rights and notices.
- **Scope:** see [supported features and limitations](https://github.com/FRANKD-UX/tessera/blob/v0.1.0/docs/release/SUPPORT.md). AETHER is a partial export with explicit diagnostics. Home → Work pointer frame gaps of 133.3 ms and 83.3 ms missed the 50 ms gate; keyboard replay passed at 50 ms. In distribution qualification, Case → Services recorded a 66.6 ms pointer gap and passed its keyboard recheck at 50 ms. Native elapsed timing remains inconclusive.

[Distribution qualification evidence](https://github.com/FRANKD-UX/tessera/tree/release/first-public-candidate/fixtures/release/0.1.0) includes the actual install, reproducible downloads, file-level comparison, 38 settled comparisons, six journeys, and the security/dependency checks. Source: `0b443b3ebbf4a28b36746bee3e792488aa91c94f`.
