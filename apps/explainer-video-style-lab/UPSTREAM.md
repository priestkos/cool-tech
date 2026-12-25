# Upstream: explainer-video

| Field | Value |
| --- | --- |
| Repository | https://github.com/doorlessai/explainer-video |
| Commit | `54a75ec737d3f184998b5efeff1e823d6253c048` |
| Committed | 2026-12-20T11:40:13Z (2026-12-20T19:40:13+08:00) |
| License | MIT (`public/vendor/explainer-video/LICENSE`, Copyright (c) 2026 Crazy Mei) |
| Upstream version | 4.0.0 (132 styles at this commit) |

## Catalog source

The React shell reads **`src/lib/catalog-data.json` only** (built by `scripts/sync-vendor.mjs` from upstream `docs/styles-data.js` at sync time). **`styles-data.js` and `styles/<id>/style.json` are not shipped** in `public/vendor/` — nothing in demos/runtime imports them at runtime.

## Vendored paths (`public/vendor/explainer-video/`)

| Path | Purpose |
| --- | --- |
| `demos/<style>/index.html` | 132 static demo scenes (from upstream `docs/demos/`, relative imports preserved) |
| `runtime/*.js` | Reachable runtime modules (pruned from upstream `docs/runtime/`) |
| `vendor/three.module.js` | three.js **r170** (MIT) |
| `vendor/jsm/**` | three addons referenced by demos/runtime |
| `LICENSE` | MIT |

**Not vendored** (pruned): upstream `core/`, `skills/`, `docs/cards/`, `docs/readme/`, `docs/trailer/`, plugin manifests, unreachable runtime shaders/fx, etc.

## Local patches (security / CodeQL)

- `vendor/three.module.js` — `generateUUID()` uses `crypto.getRandomValues()` only (CodeQL `js/insecure-randomness`).
- `runtime/stage.js` — in `capture=1` mode, `_flattenCaptureComposite()` flattens WebGL under the 2D HUD into `explainer-canvas` so scaled iframe previews and headless screenshots composite towers (transparent 2D over WebGL otherwise paints black in captures only).

## Lab integration

- Vite serves vendored demos under `BASE_URL/vendor/explainer-video/…`.
- Lab iframe `src` is built only from allowlisted style ids (`src/lib/demo-url.ts`).
- Transport controls drive the real `ExplainerStage` via same-origin `STAGE` / `seekTo`.