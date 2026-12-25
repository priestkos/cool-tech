# Upstream vendoring: animated-sog

| Field | Value |
| --- | --- |
| Repository | https://github.com/arrival-space/animated-sog |
| Commit | `49ecea578d34891bb945e496d31c260463ca1b29` |
| Committer date (UTC) | `2026-11-30T02:01:19Z` |
| License | MIT (`vendor/animated-sog/LICENSE`) |
| npm package | `animated-sog` in upstream `js/` (not installed from npm here) |

## Kept files (runtime + test import graph)

Seeded from app entry points `@animated-sog/three`, `@animated-sog/decode`, and lab tests on `vendor/animated-sog/js/src/core/decode.js`:

- `vendor/animated-sog/LICENSE`
- `vendor/animated-sog/js/README.md`, `js/package.json`
- `vendor/animated-sog/js/src/core/` — `container`, `decode`, `dequant`, `half`, `inflate`, `layout`, `motion`, `planes`, `reader`, `sort`, `splats`, `util`, `worker` (17 modules total under `js/src/`)
- `vendor/animated-sog/js/src/three/` — `index.js`, `AsogThreePlayer.js`, `shaders.js`
- `vendor/animated-sog/js/src/playcanvas/chunks.js` — GLSL chunk strings imported by `shaders.js` (no PlayCanvas runtime)
- `vendor/animated-sog/test-data/` — bundled Rubloff `.asog` clips for unit tests

## Pruned (not vendored)

| Path | Reason |
| --- | --- |
| `js/src/index.js` | Not imported by this lab |
| `js/src/playcanvas/AsogPlayer.js`, `playcanvas/index.js` | PlayCanvas player; outside three.js graph |
| Upstream `examples/`, `rust/`, CI, docs outside `js/` | Not in production import graph |

## Patches / hygiene

- **three.js** is the npm dependency `three@0.187.0` (Vite bundle). No vendored three build; `MathUtils.generateUUID` in 0.187.0 uses `crypto.getRandomValues()` — no local UUID patch.
- Vendored `.js` reviewed against CodeQL pre-audit checklist (no script-tag JSON injection, regex HTML sanitization, etc.).

## Build tooling (this refresh)

```bash
cd apps/asog-player-lab && bun install && bun audit && bun run build && node scripts/audit-lockfile-age.mjs
```

See `lockfile-age-audit.json` for the `2026-12-22T11:29:00Z` publish-age gate and `bun audit` output.