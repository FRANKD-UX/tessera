# Supported features and known limits

The [M6 evidence](../handoffs/M6-PACKAGED-QUALIFICATION.md) qualifies the following bounded sets on self-hosted Penpot 2.20.0 and Chrome 159. The [capability matrix](../testing/M4-CAPABILITY-AND-READINESS.md) links individual feature controls.

| Area | Qualified examples | Out of scope or limited |
|---|---|---|
| Structure and layout | Explicit read-only board selection; native flex/grid subsets; explicit mobile/tablet/desktop mappings and registered routes. | Arbitrary raw affine transforms, inferred responsive intent, and cross-canvas route resolution are unavailable. Route/viewport remounts may lose composition-local state. |
| Type, effects and assets | Supported text runs, wrapping, measured baselines, bundled catalog fonts, approved local PNG/JPEG, authored vectors, and supported gradients, strokes, shadows and clipping. | Arbitrary fonts, raw SVG, general image cropping and image semantics, some effect/mask combinations, and cross-renderer font equivalence are not qualified. |
| Reuse and themes | Qualified components, observable variants and overrides, CSS variables and light/dark token mapping. | Ambiguous counterpart identity produces a diagnostic. Detached instances cannot be mapped back to an original component; arbitrary local interactive state is not synthesized. |
| Interactions and motion | Authored same-canvas navigation, history, confirmed board-level overlays, eligible focus/keyboard behavior, reduced motion, and supported dissolve/slide/route push. | Custom anchors, other placements/actions and animations without usable metadata are not qualified. Test the actual generated paths and hosting fallback. |
| Packaging | Deterministic editable React/TypeScript/CSS Modules project with Vite, local assets, and source-linked diagnostics. | No backend, auth, inferred business logic, round-trip sync, or ADA runtime dependency. A partial marker is not a claim of complete fidelity. |

The tested caps include 19 selected boards, 500 nodes, 64 descendant levels, 4 Mi UTF-16 code units of IR, 16 images (2 MiB each, 8 MiB total), 16 Mi decoded pixels per image, and an archive limit of 2,048 files and 12 MiB of file contents. See the [plugin usage notes](../../apps/plugin/README.md) for retry and cancellation behavior. A nonabortable Penpot read may finish internally; its late result is discarded.

**Timing:** Home → Work missed the 50 ms frame-gap gate on pointer runs (133.3 ms and 83.3 ms). A targeted keyboard replay passed at 50 ms. [The misses and the passing scope](../../fixtures/m6/stakeholder-review/timing-history/) remain in the record. Native elapsed timing is **inconclusive**; this is not a claim of animation cadence on every host or input path.
