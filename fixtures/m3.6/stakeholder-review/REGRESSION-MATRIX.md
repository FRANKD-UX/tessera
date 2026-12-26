# M3.6 regression matrix

The only production compiler changes select an opaque ancestor for qualified simple-text rasterization, contain per-instance CSS variables, and allow shared identical projections under already-established component identities. Capture, assets, rich flow, token resolution and effects lowering are unchanged. [Impact data](regressions/impact.json) records the earlier captures' component count and lack of nested uniform text; for ALTO and AUREL the archived generated layer modules have no nested layer calls or component manifest. Browser results were reused where none of the changed production paths could affect the fixture.

| Control | Disposition | Result or reference |
|---|---|---|
| M1 capture and selection | Reused browser evidence; root automated tests rerun | [Read-only selection, hierarchy and cancellation](../../m3.5/stakeholder-review/regressions/m1-live-checks.txt). The adapter and bridge did not change. |
| M2 standalone | Reused prior live control | [0.148%, geometry 0](../../m3.5/stakeholder-review/regressions/m2-metrics.json). |
| M2.1 Fieldnotes | Reused prior live control | [0.603%, no measurable geometry delta](../../m3.5/stakeholder-review/regressions/m21-metrics.json). |
| M3.1 Northline | Reused prior live control | [0.107%, permission withholding and deduplication](../../m3.5/stakeholder-review/regressions/m31-live-checks.txt). |
| M3.1 ALTO | Reused accepted live proof | [0.515%, exact qualified JPEG dimensions/digests](../../m3.1/stakeholder-review/README.md). |
| M3.2 In Transit | Reused prior live control | [0.841%](../../m3.5/stakeholder-review/regressions/m32-metrics.json); [six wrapped lines and 0.797 CSS px worst baseline delta](../../m3.5/stakeholder-review/regressions/m32-typography-proof.json). |
| M3.3 Nocturne | Reused fresh M3.5 control | [0.391%, 0.016 CSS px](../../m3.5/stakeholder-review/regressions/nocturne-metrics.json). Its text remains on the viewport-fill path; its masked descendants do not contain uniform text. |
| M3.4 AUREL | Reused accepted regression | [0.495% Light, 0.115% Dark](../../m3.5/stakeholder-review/regressions/aurel-metrics.json); [nine-element token change](../../m3.5/stakeholder-review/regressions/aurel-token-propagation.json). Captured layers are direct children of the viewport; there are no reusable override variables. VERTEX additionally exercises the unchanged theme resolver in composed components. |
| M3.5 FORMA | **Fresh installed-plugin rerun** | [0.414%, 0.016 CSS px](regressions/forma-metrics.json); [reuse and mutations](regressions/forma-reuse.json). Primary button 252→33 flagged pixels; Secondary and Outline stay at 84 and 140. Original M3.5 evidence was preserved; original source board and its saved native reference were reused for the new packaged export. |

The [FORMA renderer experiment](regressions/forma-text-investigation.json) kept the archive and source unchanged. An in-browser light-ink probe on the opaque dark Primary surface reduced its flags from 252 to 33. Applying geometric precision or dropping the existing identity filter globally increased the board's flagged pixel counts from 4,111 to 7,989 or 9,676. No global browser rendering rule or comparison threshold was changed. Other small text regions still differ locally; the board and geometry gates pass.
