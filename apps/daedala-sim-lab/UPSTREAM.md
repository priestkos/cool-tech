# Upstream: metavert-io/daedala

| Field | Value |
|--------|--------|
| Repository | https://github.com/metavert-io/daedala |
| Tag | `v0.1.0` |
| Commit | `bee70664879e530a549c17efc53a33090899f70e` |
| Committed | `2026-12-13T17:42:13Z` |
| License | MIT |

Verified ≥72h before install (Dec 16, 2026).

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

Upstream `console/`, `cli/`, `bin/`, `test/`, `.github/`, docs, and example packs not in the lab catalog. Within `vendor/daedala/src/`, **ops**, **solvers**, and **nodes** modules not reachable from the four pack bake graphs + pack web viewers + `daedala-shell` were removed (see `scripts/trace-import-graph.mjs`). Removed trees include `city/`, `sound/`, `collide/`, `walk/`, `pick/`, `cache/`, and unused ops (e.g. `firespread`, `liquid`, `weather`).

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
| `src/project/context.js`, `src/project/cacheindex.js` | Trailing path separators trimmed without regex (CodeQL redos). |
| `src/ops/index.js` | Registry limited to ops used by shipped pack scenes + `export`. |
| `vendor/daedala/package.json` | `exports` trimmed to kept solvers/nodes. |
| `packs/hello/web/src/code.js` | Check list and source lines use DOM APIs instead of attribute `innerHTML`. |

## CodeQL / randomness

- Vendored `sound/` removed (not in import graph); no `Math.random()` in kept vendored runtime for tokens/IDs.
- `three@0.187.0` remains on npm (`MathUtils.generateUUID` unchanged).