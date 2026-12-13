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

Vendored copy: `vendor/archify-v3.3.5.tar.gz` (from tag v3.3.5), extracted to `node_modules/archify-upstream/` on `bun install` via `scripts/extract-archify-vendor.mjs`.

Runtime integration:

- Validation uses `vendor/archify/bin/archify.mjs validate architecture <input> --json`.
- Rendering uses `vendor/archify/bin/archify.mjs render architecture <input> <output.html>`.
- Architecture Delta uses `vendor/archify/delta/architecture-delta.mjs` (`compareArchitecture`, `architectureDeltaChangeRows`).

Checked-in fixtures under `fixtures/` are upstream JSON sources (MCO runtime map, web app, production deployment, drilldown overview, checkout platform base/head). The MCO fixture omits repository/source-evidence fields so validation can run offline without a live git checkout; topology and labels match the upstream `docs/cases/mco-runtime.architecture.json` map.

Copyright and license notices remain in the upstream tree. This demo is not affiliated with the Archify authors beyond use under Apache-2.0.