# Upstream: living-materials

| Field | Value |
| --- | --- |
| Repository | https://github.com/pradeepxkapoor/living-materials |
| Commit | `a3504fe2ca811e7c88d5221026b445477117e440` |
| Tag message | Living Materials 0.1.0 |
| Committed (UTC) | 2026-12-26T20:25:08Z |
| License | MIT |
| Source post | https://x.com/pradeepXkapoor/status/2136967797142143348 |
| Vendored path | `vendor/living-materials/src/` |

## Vendored import graph

`scripts/sync-vendor.mjs` checks out the pin, then `scripts/trace-import-graph.mjs` keeps:

- All modules reachable from the lab `src/` imports of `living-materials` and `vendor/living-materials/src/index.js`
- All eight material modules (`scales`, `solid`, `crystal`, `liquid`, `strands`, `feathers`, `wings`, `gem`) plus `export/surface.js` (liquid volume mesh)
- `forms/worker.js` (form build worker)

Pruned before commit: `examples/`, `studio/`, `rig/`, `tests/`, `skills/`, `element.js`, `three.js`, `film.js` (if unreachable), unused `export/*` except `surface` chain, docs-only paths.

## Patches

Minimal security hardening on the vendored pin (behavior preserved for normal inputs):

| File | CodeQL / issue | Change |
| --- | --- | --- |
| `forms/build.js` | `js/unvalidated-dynamic-method-call` | `MAKERS` and `FLOW_GUIDES` use null-prototype tables; `resolveMaker` / `resolveFlowGuide` require `Object.hasOwn` + `typeof fn === 'function'` before calling. |
| `forms/index.js` | `js/polynomial-redos` | SVG markup detection and root-tag rewrite use bounded `indexOf` / attribute scans instead of `/<svg…>/` backtracking regexes. |
| `forms/index.js` | `js/unvalidated-dynamic-method-call` | `raster` dispatch uses `resolveRaster` with the same allowlist pattern as `build.js`. |

No other upstream logic changes. No `three.js` / `MathUtils.generateUUID` vendored.

Regenerate vendor: `bun run sync:vendor` from `apps/living-materials-lab/`. That runs `scripts/trace-import-graph.mjs`, then `scripts/apply-vendor-patches.mjs`, which overlays the patched `src/forms/build.js` and `src/forms/index.js` from `scripts/vendor-patches/`.