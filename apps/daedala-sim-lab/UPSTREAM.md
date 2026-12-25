# Upstream: metavert-io/daedala

| Field | Value |
|--------|--------|
| Repository | https://github.com/metavert-io/daedala |
| Tag | `v0.1.5` |
| Commit | `e667ceeee83a90fafe89f1975b057ddddc9c7f91` |
| Committed | `2026-12-21T12:32:53Z` |
| License | MIT |

Verified strictly before `2026-12-22T11:29:00Z` (72h policy cutoff).

## Vendored paths

| Path | Purpose |
|------|---------|
| `vendor/daedala/src/` | Pruned Daedala runtime (ops, solvers, nodes, graph, host GPU bake path) |
| `vendor/daedala/types/` | Type declarations |
| `vendor/daedala/LICENSE` | MIT |
| `vendor/daedala/THIRD_PARTY_NOTICES.md` | Upstream notices |
| `packs/hello/` | Upstream `examples/hello` (hills, city, impostor, VAT scenes) |
| `packs/growth/` | `examples/growth` |
| `packs/destruction/` | `examples/destruction` |
| `packs/erosion/` | `examples/erosion` |

## Pruned (not vendored)

Upstream `console/`, `cli/`, `bin/`, `test/`, `.github/`, docs, and example packs not in the lab catalog. Within `vendor/daedala/src/`, **ops**, **solvers**, and **nodes** modules not reachable from the four pack bake graphs + pack web viewers + `daedala-shell` were removed (see `scripts/trace-import-graph.mjs`, including runtime `Worker` / `loader-hooks` peers). Removed trees include `city/`, `sound/`, `collide/`, `walk/`, `pick/`, `cache/`, and unused ops (e.g. `firespread`, `liquid`, `weather`).

Pack `web/src/shell.js` duplicates were dropped; all viewers import `src/daedala-shell/shell.js`.

## NPM dependencies (not vendored)

- `three@0.187.0` from npm (not vendored).
- Bake-time: `webgpu@0.6.2` for Node headless GPU in `scripts/bake-all.mjs`.
- Runtime: `manifold-3d@4.0.0`, `@dimforge/rapier3d-simd-compat@0.21.0` (destruction rigid).

## Lab integration

- Shared viewer shell: `src/daedala-shell/shell.js` (`fail()` uses DOM `textContent` / `<code>` nodes).
- Baked assets: `public/packs/<pack>/data/` via `scripts/bake-all.mjs`.

## Documented vendored patches (behavior-preserving)

| File | Change |
|------|--------|
| `src/project/cacheindex.js`, `src/project/context.js` | Trailing path separators trimmed without regex (CodeQL redos). |
| `src/render/render.js` | `parseClip` uses a linear scan instead of a backtracking clip-spec regex (CodeQL `js/polynomial-redos`). |
| `src/ops/index.js` | Registry limited to ops used by shipped pack scenes + `export`. |
| `vendor/daedala/package.json` | `exports` trimmed to kept solvers/nodes; version `0.1.5`. |
| `packs/hello/web/src/code.js` | Check list and source lines use DOM APIs instead of attribute `innerHTML` for highlighted source. |

## CodeQL / randomness

- Vendored `sound/` removed (not in import graph); kept vendored runtime uses seeded `rand.js`, not `Math.random()` for simulation IDs.
- `three@0.187.0` remains on npm (`MathUtils.generateUUID` unchanged).