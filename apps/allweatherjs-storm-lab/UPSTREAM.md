# Upstream: AllWeatherJS

| Field | Value |
|-------|-------|
| Repository | https://github.com/maxliebscher/AllWeatherJS |
| Git commit | `4876307de96e7be156c8932195aa4bba9bb71f4f` |
| Version | 0.2.1 |
| Committed | 2026-12-17T08:31:00Z |
| License | MIT (Copyright (c) 2026 Max Liebscher and AllWeatherJS contributors) |

## Vendored paths

All paths under `vendor/allweatherjs/`:

- `LICENSE`
- `src/**` — full library tree reachable from the valley demo import graph (see below), except pruned files.
- `demo/` — valley scene modules only: `botany.js`, `grain.js`, `glass-optics.js`, `instruments.js`, `lens-gpu.js`, `needles.js`, `overlook.js`, `plant-gpu.js`, `plant.js`, `season-light.js`, `squall.js`, `start.js`, `terrain.js`, `valley-gpu.js`, `valley.js`, `weather-glass.js`, `webgl.js`.

Runtime worker loads (included via `src/`):

- `src/sound-dsp.js` (audio worklet, loaded from `src/sound.js`)
- `src/clouds/bake-worker.js` (module worker, loaded from `src/prepare.js`)

## Pruned (not vendored)

Upstream content outside the production import graph for this lab:

- Repository root: `index.html`, `README.md`, `package.json`, `package-lock.json`, `vite.config.js`, `.gitignore`
- `docs/`, `test/`, `tools/`, `.github/`
- `demo/main.js`, `demo/lens.js`, `demo/overlook.js` (standalone lens view), entire `demo/woodland/**`
- `src/gpu/shadow.js` (only exported as optional `./shadow-gpu`; unused by valley lab)

## Patches

None on vendored AllWeatherJS sources. **three@0.187.0** is installed from npm (not vendored); no `MathUtils.generateUUID` patch required.

## CodeQL notes

- `src/gpu/assemble.js` builds a regex from internal shader function names (not user-controlled); pattern is linear, kept as part of GPU squall path.
- Upstream `src/` at this commit does not use `Math.random()` for security-sensitive IDs.