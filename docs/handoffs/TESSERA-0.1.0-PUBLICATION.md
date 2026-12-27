# Tessera v0.1.0 — publication and roadmap closure

**Published and publicly verified.** Frank accepted the [final distribution qualification](FIRST-DISTRIBUTION-QUALIFICATION.md) at `e3882bd0165c973552314a737540f452a24a4631` and authorized publication of the exact three assets. GitHub published [Tessera 0.1.0](https://github.com/FRANKD-UX/tessera/releases/tag/v0.1.0) at **2026-12-27 10:44:20 UTC**. The annotated tag resolves to `0b443b3ebbf4a28b36746bee3e792488aa91c94f`. Prior acceptance tags and evidence remain unchanged.

## Public checks

Verified the release page, versioned docs, public repository metadata and annotated tag without authentication. Downloaded each release asset from its direct public link and computed SHA-256 independently. The release contains exactly these three assets:

| Download | Verified SHA-256 |
|---|---|
| [tessera-plugin-0.1.0.tar](https://github.com/FRANKD-UX/tessera/releases/download/v0.1.0/tessera-plugin-0.1.0.tar) | `9b3c4e34ae30ea2d0ef873170ed82f65af953cdc0353fcd383924248d4877ebb` |
| [tessera-aether-0.1.0.tar](https://github.com/FRANKD-UX/tessera/releases/download/v0.1.0/tessera-aether-0.1.0.tar) | `748eb59553ebbc30e85267831c7354e0d540bfd67a1c04b118063aef23b0396c` |
| [SHA256SUMS](https://github.com/FRANKD-UX/tessera/releases/download/v0.1.0/SHA256SUMS) | `44acfaee4826793248c6f8c142ad6083e49ac580b4f6ed75d6c893265086428a` |

The downloaded plugin contains the canonical Apache-2.0 text, first-party notice, scoped MIT scaffold files, all six pinned browser dependency notices and both bundled-font notices. The inner AETHER ZIP matches the qualified export and retains its scoped MIT notices, OFL notice and image permission record. Specific photo credits and change disclosure accompany the ZIP in the example TAR.

The [installation guide](https://github.com/FRANKD-UX/tessera/blob/v0.1.0/docs/release/INSTALL.md), [quick-start](https://github.com/FRANKD-UX/tessera/blob/v0.1.0/docs/release/QUICKSTART.md) and [license scope](https://github.com/FRANKD-UX/tessera/blob/v0.1.0/LICENSING.md) resolve publicly. The About homepage points to the [versioned quick-start](https://github.com/FRANKD-UX/tessera/tree/v0.1.0#quick-start); topics are `penpot`, `react`, `typescript` and `vite`. The repository description still identifies the Penpot-to-React workflow. The released body matches the approved description.

## Scope and next phase

The [published limitations](https://github.com/FRANKD-UX/tessera/blob/v0.1.0/docs/release/SUPPORT.md) and release body retain the Home → Work pointer misses (**133.3 ms**, **83.3 ms**), the Case → Services pointer miss (**66.6 ms**) and the qualified keyboard replays (**50 ms**). Native elapsed timing remains **inconclusive**. AETHER remains an explicitly partial example; unsupported Penpot behaviors have not been reclassified.

**The initial M0–M6 roadmap is closed. The next phase is real-world adoption.** Use the released package for supported workflows and collect reproducible feedback. No additional engineering milestone or marketplace publication is authorized.

## Post-release default-branch integration

With Frank's separate authorization, `main` fast-forwarded from `a31bf1c1821ab1c655322fdd6102ab85a370a777` to `d8774da00add856882459939d7fd1d4095b56350`. The branches had zero divergence on the `main` side and 71 release-branch commits to integrate; no merge commit or history rewrite was needed. The integration diff brought in the already-qualified source, documentation, licenses and evidence. Compared with `v0.1.0`, production code, dependency locks and license texts were unchanged. The full historical diff flags trailing whitespace in an unchanged upstream Work Sans OFL notice; that notice was preserved byte-for-byte.

Fresh `npm ci`, lint, strict TypeScript, 57 tests, build and live npm audit passed. The audit reported zero advisories. All six rebuilt browser files matched the published plugin; all eight regression replay ZIPs and the AETHER replay matched their release qualification hashes. No new browser qualification or feature milestone was started.

Verified the public [default README](https://github.com/FRANKD-UX/tessera), [installation guide](https://github.com/FRANKD-UX/tessera/blob/main/docs/release/INSTALL.md), [quick-start](https://github.com/FRANKD-UX/tessera/blob/main/docs/release/QUICKSTART.md) and [license scope](https://github.com/FRANKD-UX/tessera/blob/main/LICENSING.md). GitHub now detects Apache-2.0 from the root `LICENSE`. That single repository-level label does not express the separate MIT grant for reusable scaffold code; [LICENSING.md](../../LICENSING.md) remains authoritative for scope. No license terms changed.

Anonymous downloads after integration matched all three published hashes above; the annotated release tag and prior acceptance tags still resolved to the same objects and commits. The release housekeeping workstream is closed.
