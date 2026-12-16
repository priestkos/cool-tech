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
| `vendor/daedala/src/` | Full Daedala runtime (`src/index.js`, solvers, nodes, ops, cache, plugins loader, Vite plugin) |
| `vendor/daedala/types/` | Type declarations (`types/index.d.ts` exports) |
| `vendor/daedala/LICENSE` | MIT |
| `vendor/daedala/THIRD_PARTY_NOTICES.md` | Upstream third-party notices |
| `packs/hello/` | Upstream `examples/hello` (scenes, `bake.mjs`, `web/`) |
| `packs/growth/` | Upstream `examples/growth` |
| `packs/destruction/` | Upstream `examples/destruction` |
| `packs/erosion/` | Upstream `examples/erosion` |

## Pruned (not vendored)

`console/`, `dist/`, `bin/`, `test/`, `.github/`, `skill/`, `schema/`, `docs/`, `scripts/` (upstream repo scripts), `examples/wind`, `examples/sand`, `examples/liquid-lab`, npm package tooling.

## NPM dependencies (not vendored)

- `three@0.187.0` from npm (not vendored). CodeQL item 10: three.js `MathUtils.generateUUID` remains upstream; this lab uses the published package as a dependency and does not ship a vendored `three.module.js` patch.
- Bake-time only: `webgpu@0.6.2` for Node headless GPU during `scripts/bake-all.mjs`.
- Runtime aligns with upstream pins: `manifold-3d@4.0.0`, `@dimforge/rapier3d-simd-compat@0.21.0` (destruction rigid solver).

## Lab integration

- Shared viewer shell: `src/daedala-shell/shell.js` (fork of example `shell.js` with embed `postMessage`, WebGL2 fallback via `WebGPURenderer({ forceWebGL })`).
- Baked assets copied to `public/packs/<pack>/data/` by `scripts/bake-all.mjs`.

## CodeQL hygiene

- Audited vendored `vendor/daedala/src/**/*.js` for checklist patterns; no `Math.random()` token/ID usage (only procedural `sound/events.js` catch SFX gate).
- Example page HTML escaping in shell uses entity map (`esc()`), not regex tag filtering.