# Upstream: Open Scenes

| Field | Value |
|--------|--------|
| Repository | https://github.com/egeozin/open-scenes |
| Commit | `d02d4e110444ad64c0930fad98c2be6a3312b549` |
| Commit date (UTC) | `2026-12-09T02:55:38Z` |
| License | MIT |

Vendored under `vendor/open-scenes/` (viewer `web/`, `server/director.mjs`, `LICENSE`, scenes `02a-night-laundry` and `01c-dusk-corner` with prebuilt `bundle/` image assets vendored for offline runtime — no CDN/R2 fetches at `bun run dev`).

Commit age was verified before build (>72 hours before install on 2026-12-12).

Minor lab-only patches in vendored `web/stream.js` (telemetry `renderer` field, `is:cmd` weather/orbit helpers).