# Upstream: stained-glass-game-vfx

| Field | Value |
|-------|-------|
| Repository | https://github.com/iamtechartist/stained-glass-game-vfx |
| Commit | `594dfa8e17d134dcb60b31336041c0cd1e7bf61f` |
| Commit date | 2026-12-07T14:27:07Z (author +0530) |
| License | MIT |
| Live demo | https://iamtechartist.com/stained-glass-game-vfx/ |

## Vendored paths

- `vendor/stained-glass-game-vfx/index.html`
- `vendor/stained-glass-game-vfx/src/` — import-reachable modules only (`main.js` graph plus `lab-integration.js` for cool-tech toggles). Pruned upstream-only files not loaded at runtime: `design.js`, `glass.js`, `swift.js`.
- `vendor/stained-glass-game-vfx/public/models/`, `public/tex/`, icons
- `vendor/stained-glass-game-vfx/LICENSE`

## Third-party assets

- Stone texture `public/tex/stone_diff.jpg` — **Dark Rock** from [Poly Haven](https://polyhaven.com/a/dark_rock) (CC0).

## Lab delta

`src/lab-integration.js` is imported by vendored `main.js` so per-effect toggles apply after each `beats()` tick without reimplementing shaders.