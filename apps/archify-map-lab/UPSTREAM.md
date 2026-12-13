# Upstream: Archify v3.3.5

This lab vendors the real [Archify](https://github.com/tt-a1i/archify) renderer, validator, and Architecture Delta implementation.

| Field | Value |
| --- | --- |
| Repository | https://github.com/tt-a1i/archify |
| Tag | v3.3.5 |
| Annotated tag | `a59f876cfb11e362ae24273c78263e8de34f178a` |
| Commit | `9045d28304f325409b5170198633bb653fc203b9` |
| Release | 2026-12-06T12:27:08Z |
| License | Apache-2.0 |

Vendored tree: `vendor/archify/` (pruned from tag v3.3.5; see below).

Runtime integration:

- Validation uses `vendor/archify/bin/archify.mjs validate architecture <input> --json`.
- Rendering uses `vendor/archify/bin/archify.mjs render architecture <input> <output.html>`.
- Architecture Delta uses `vendor/archify/delta/architecture-delta.mjs` (`compareArchitecture`, `architectureDeltaChangeRows`).

## Pruned paths (not required for architecture validate/render in this lab)

Removed from the upstream tree after import:

- `modules/` (entire code-analysis subsystem, including `overlay/client/*.js`)
- `pr/` (story SVG packaging)
- `renderers/{workflow,sequence,dataflow,lifecycle,erd,tree,class,timeline,waterfall,explainer}/`
- `explainer/render.mjs`, `explainer/browser-check.mjs`, `explainer/prepare.mjs`, `explainer/patch.mjs`
- `examples/`, `migrations/`
- `story/` except `story/vendor/html-parser.mjs` (+ license files)

Kept: `bin/`, `scripts/check-render-output.mjs`, `renderers/architecture/`, `renderers/shared/`, `schemas/`, `delta/`, `assets/template.html`, minimal `explainer/` deps for the artifact checker, `brand-marks/`, `locales/`.

## Security patches (lab-maintained diffs vs v3.3.5)

| File | Issue | Patch |
| --- | --- | --- |
| `renderers/shared/svg-tags.mjs` | ReDoS on `SVG_TAG_TOKEN` | Replace nested attribute alternation with linear `[^>]*` tag opener (`9045d28…` line 4). |
| `renderers/shared/svg-bake.mjs` | Residual `<style` in baked CSS | Loop `<style>…</style>` baking until stable; reject baked CSS containing `<`, `&`, or `<style` tags (`assertBakedCssSafe`). |
| `delta/architecture-delta.mjs` | Incomplete iframe stripping | `stripIframeBlocks()` removes iframe blocks via index scans (no regex replace on tainted HTML) and fails closed if `<iframe` remains. |
| `assets/template.html` | Open redirect / unsafe hrefs | `isSafeExternalUrl()` plus `new URL()` re-parse before `setAttribute('href')` on repository/source links; relative cross-page drilldown navigation relies on static rendered anchors (no runtime `location.assign` or dynamic relative `href` assignment). Passport drilldown rows are text-only; use SVG drilldown links in multi-page output. |

Checked-in fixtures under `fixtures/` are upstream JSON sources (MCO runtime map, web app, production deployment, drilldown overview, checkout platform base/head). The MCO fixture omits repository/source-evidence fields so validation can run offline without a live git checkout; topology and labels match the upstream `docs/cases/mco-runtime.architecture.json` map.

Copyright and license notices remain in the upstream tree. This demo is not affiliated with the Archify authors beyond use under Apache-2.0.