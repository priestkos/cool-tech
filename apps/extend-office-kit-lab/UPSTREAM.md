# Upstream and vendoring

Packages are installed from npm (not vendored source). Vite bundles them at build time.

## Direct pins

| Package | Version | Published (UTC) | Published (IST) | License |
| --- | --- | --- | --- | --- |
| `@extend-ai/pages` | `0.6.7` | `2026-12-22T08:08:50.871Z` | Dec 22, 1:38 PM | MIT AND Apache-2.0 AND OFL-1.1 |
| `@extend-ai/slides` | `0.6.4` | `2026-12-22T08:12:32.922Z` | Dec 22, 1:42 PM | MIT AND Apache-2.0 AND OFL-1.1 |
| `@extend-ai/react-docx` | `0.16.0` | `2026-12-22T09:02:06.861Z` | Dec 22, 2:32 PM | MIT (`d740af2`) |
| `@extend-ai/react-xlsx` | `0.27.0` | `2026-12-22T09:01:58.700Z` | Dec 22, 2:31 PM | MIT (`9b6c35b`) |
| `@extend-ai/react-pptx` | `0.8.0` | `2026-12-22T08:56:45.531Z` | Dec 22, 2:26 PM | MIT (`aa2225d`) |

Not used: `@extend-ai/react-docx@0.16.1` (too young), `@extend-ai/office-agent-kit`, optional `@extend-ai/office-charts` (charts via `react-xlsx`).

## Upstream repos

- https://github.com/extend-hq/office-kit (`cec93945a360fe59f6493b86e42a6872948ff271`, Dec 22, 2026)
- https://github.com/extend-hq/react-docx
- https://github.com/extend-hq/react-xlsx
- https://github.com/extend-hq/react-pptx

## Bundled sample files (committed)

| File | Bytes | Origin |
| --- | ---: | --- |
| `public/samples/crazy-chart-zoo-subtypes.xlsx` | 82,087 | `extend-hq/react-xlsx` tag `v0.27.0` playground example |
| `public/samples/generative-ai.pptx` | 537,812 | `extend-hq/react-pptx` tag `v0.8.0` playground sample |
| `public/samples/lab-report.docx` | ~1,546 | Generated in-repo via `scripts/create-sample-docx.mjs` using `createMinimalDocxPackage` + `packageToArrayBuffer` from `@extend-ai/react-docx` (OOXML body with headings, paragraph, table, bullet lines) |

Pruned: upstream playground apps, tests, docs, source maps, and package tarballs are not copied.

## Patches

None to upstream packages. Demo app code only.

## Runtime network

Playwright capture records same-origin requests to the static server only (see `docs/capture-report.json`). No third-party runtime requests in normal use.

## License redistribution

Font and WASM third-party notices ship inside the npm packages; see `THIRD_PARTY_NOTICES.md` for a short index. OFL font data is loaded from hashed bundles emitted by Vite, not committed separately.