# WeedsJS upstream pin

- **Repository:** https://github.com/maxliebscher/WeedsJS
- **Version:** 0.14.0
- **Commit:** `538864c34746df720b21ff773b566e55bbe3af21`
- **Committed:** 2026-12-14T11:28:12Z
- **License:** MIT (see `vendor/weedsjs/LICENSE`)

## Vendored paths

All modules under `vendor/weedsjs/` (upstream `src/` at this commit):

- `biome.js`, `bloom-crops.js`, `brambles.js`, `crops.js`, `field.js`, `foliage.js`, `grass.js`, `habitat.js`, `perennials.js`, `plants.js`, `roots.js`, `stems.js`, `sunflower.js`, `tracks.js`, `vineyard.js`
- `LICENSE`

Adapted upstream lab code (behavior reference at the same commit), under `src/meadow/`:

- `controls.js`, `horizon.js`, `plots.js` (copied; `plots.js` import retargeted to vendored field entry)
- `tuning-core.js` (DOM-free excerpt of `lab/tuning.js`)
- `runner.js` (single-viewport host adapted from `lab/main.js`)

## Pruned (not shipped)

Upstream repo content not copied: `lab/` pages except logic above, `docs/` media, `test/`, `scripts/`, `.github/`, `package.json`, examples, and any assets not imported by the demo.

## three.js

Installed from npm at **0.187.0** (not vendored). No `Math.random()` patches required in app code; upstream WeedsJS `src/` at this commit does not use `Math.random()` for IDs.

## Age check

Commit `538864c` is ≥72 hours old relative to 2026-12-17 (verified via `git log -1` at build time).