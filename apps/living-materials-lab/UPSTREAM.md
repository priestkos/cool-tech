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

None on upstream logic at this pin. No `three.js` / `MathUtils.generateUUID` vendored.

Regenerate vendor: `bun run sync:vendor` from `apps/living-materials-lab/`.