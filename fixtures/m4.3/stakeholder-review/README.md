# MERIDIAN stakeholder evidence

[Qualification and reproduction](../../../docs/handoffs/M4.3-NAVIGATION-AND-ROUTING.md) · [original unmodified React ZIP](meridian-react-project.zip) · [photo credits and license terms](../assets/README.md) · [photo SHA-256 mapping](photo-sha256.txt) · [local preview](http://127.0.0.1:19048/)

| Evidence | Artifacts |
| --- | --- |
| Penpot 2.20.0 public actions and authored sources | [isolated API probe](api-probe.json), [12-board readback](public-readback.json), `native-*.json` (source boxes, native baselines and screenshot hashes) |
| Installed plugin and routing | [plugin screenshot](plugin.png), [entered mapping and invalid-input cases](route-configuration.json), [validated routing IR](routing.ir.json), [export manifest](export-manifest.json), [diagnostics](export-diagnostics.json) |
| Generated application | [routing runtime](generated-navigation.tsx), [viewport and page selection](generated-routed-pages.tsx), [shared component manifest](component-manifest.json), [source audit](generated-source-audit.json), [verified ZIP](meridian-react-project.zip) |
| Browser behavior | [navigation/history/refresh/keyboard](navigation-results.json), [rendered authored controls](authored-link-verification.json), [responsive and theme transitions](viewport-routing.json), [short-viewport checks and final live tab](review-session.json), [build and runtime log](live-checks.txt) |
| Visual comparisons | `penpot-*.png` (actual 1× reference), `react-*.png` (production), `diff-*.png` (Pixelmatch), [metrics for all 24 comparisons](visual-comparison.json), [baseline budget investigation](baseline-budget-investigation.json) |
| Build and checks | [plugin build](plugin-build.txt), [root tests and lockfile audit](root-checks.txt), [regression matrix](regressions/README.md) |

Each suffix names a logical page (`home`, `destinations`, `detail`, `about`), viewport (`mobile`, `tablet`, `desktop`), and appearance (`light`, `dark`). All screenshots and metrics come from the source boards or the unedited generated project. The `diff` images use threshold `0.1`, with antialiasing included and no masks. ZIP SHA-256: `94cbb55e870bf7fa99823cd80f8b71e7e15ef9ffc20936d8939cee1160f8e378`.
