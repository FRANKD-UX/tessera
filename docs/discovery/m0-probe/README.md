# M0 read-only qualification probe

This is a small local measurement utility. Use it only with a synthetic, disposable Penpot file. The manifest requests `content:read`, `library:read` and `allow:downloads`. The probe reads the active page and saves its findings through a browser download; it has no design-writing calls.

## Run

1. Start the pinned Penpot 2.20.0 Compose stack as described in the [handoff](../../handoffs/M0-STAKEHOLDER-REVIEW.md#host-and-self-hosting). The probe expects Penpot at `http://localhost:19001` and serves solely on loopback at port `19002`.
2. From this directory, run `npm ci` then `npm run serve`. In a Penpot workspace, open **Plugins → Plugins manager**, install `http://localhost:19002/manifest.json`, confirm the three permissions and open the plugin.
3. Select a synthetic board. Click **Run read-only probe** and then **Download evidence ZIP**. The ZIP contains `probe.json`, available `reference.png`/`reference.svg` from native shape export and an original image byte sample if one was captured. Inspect all per-call errors and null/empty results before assigning coverage. `null` on an unauthored fixture is an untested feature.
4. Compare in Chrome with `CHROME_BIN=/path/to/chrome npm run compare -- /path/to/tessera-m0-probe.zip /path/to/private-evidence`. The command renders the HTML/CSS/font snippets, blocks network and script requests, asserts the board and native PNG dimensions agree, writes baseline/reference/diff PNGs and reports differing pixels and asset failures. It returns nonzero beyond the 1% pixel budget or on network/asset failures. Native CSS may name instance resources that this offline baseline deliberately does not fetch. For those fixtures, separately qualify rewriting to authorized local bytes before making a fidelity claim. The ZIP is probe evidence, not a React export.

## Synthetic fixture checklist

Author each case in the normal Penpot UI. Keep boards at integer dimensions, at most 2048×2048. For the passing baseline, use a white 320×180 freeform board and one `#B1B2B5` rectangle, 74×50 at board-relative `(48,40)`, with no fonts or image assets. For the failing raw flex/media baseline, add a synthetic 16×16 red PNG as a child and set row-reverse flex with start alignment and justification, column gap `15`, and padding `[40,48,40,48]`. Save before probing. Record the authored inputs and compare the selected board at 1×; repeat for each board and renderer profile in scope. The [runtime observations](../M0-CAPABILITY-MATRIX.md#local-runtime-observations-and-browser-tooling-checks) record both results.

| Separate fixture | Authoring needed to exercise the API |
| --- | --- |
| Layout/text | A flex board with a nested grid, different track types, padding/gaps and one absolute child; a narrow mixed-style text run, and an instance-local font whose CSS URL can be identified. |
| Media | A created-for-test local PNG as a fill with a deliberately obvious crop; log original bytes and compare painted geometry with the reference PNG. Add a separate bounded vector with a clipping case. |
| Tokens/components | Two ordered sets with a duplicate name, an alias, an active named theme and a bound fill. A two-member variant family, nested instance and visibly changed override. Do not switch active themes in the probe. Compare the effective instance and definition to assess which override details survive readback. |
| Motion | Two boards and a third overlay. Add an explicit click navigation and dissolve, a delayed navigation, and an overlay with an authored non-default anchor. Compare returned destination IDs and duration, easing, direction and trigger delay where applicable. Compare viewer behavior separately. |

Do not add browser profiles, downloaded archives, design files or traces to Git. Record only reviewed synthetic results or summaries in the [capability matrix](../M0-CAPABILITY-MATRIX.md).
