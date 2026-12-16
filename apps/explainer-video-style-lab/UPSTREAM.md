# Upstream: explainer-video

| Field | Value |
| --- | --- |
| Repository | https://github.com/doorlessai/explainer-video |
| Commit | `c07f287d3828deda3fcffb15ea1887cb532e1a01` |
| Committed | 2026-12-13T06:09:35Z (2026-12-13T14:09:35+08:00) |
| License | MIT (`public/vendor/explainer-video/LICENSE`, Copyright (c) 2026 Crazy Mei) |
| Upstream version | 4.0.0 (132 styles at this commit) |

## Catalog source

This lab uses **`public/vendor/explainer-video/styles-data.js`** (generated upstream gallery catalog) plus per-style **`styles/<id>/style.json`** copies for metadata parity. The React app imports a build-time JSON extract at `src/lib/catalog-data.json`.

## Vendored paths (`public/vendor/explainer-video/`)

| Path | Purpose |
| --- | --- |
| `demos/<style>/index.html` | 132 static demo scenes (from `docs/demos/`, relative imports preserved) |
| `runtime/*.js` | `stage.js`, `player.js`, `motion.js`, `physical-world.js`, `three-helpers.js`, `cinema.js`, `cinema-fx.js`, `primitives.js`, `repo-payload.js` |
| `vendor/three.module.js` | three.js **r170** (MIT) |
| `vendor/jsm/geometries/RoundedBoxGeometry.js` | three addon |
| `vendor/jsm/environments/RoomEnvironment.js` | three addon |
| `vendor/jsm/objects/MarchingCubes.js` | three addon |
| `vendor/jsm/utils/BufferGeometryUtils.js` | three addon |
| `styles/<style>/style.json` | Catalog metadata per vendored style |
| `styles-data.js` | Full station/style gallery data |
| `LICENSE` | MIT |

**Not vendored** (pruned): `core/` (CLI, Node server, Playwright render, MCP, Python audio), `skills/`, `styles/*/demo/` duplicates, `styles/*/STYLE.md`, `styles/INDEX.md`, `docs/cards/`, `docs/readme/`, `docs/trailer/`, `docs/index.html`, `docs/runtime/shaders.js`, `docs/runtime/sketch-fx.js`, `docs/vendor/jsm/math/ImprovedNoise.js`, plugin manifests, images outside demo data URIs.

## Local patches (security / CodeQL)

- `vendor/three.module.js` — `generateUUID()` uses `crypto.getRandomValues()` instead of `Math.random()` (CodeQL `js/insecure-randomness`; visual/demo behavior unchanged).
- `runtime/stage.js` — in `capture=1` mode, flatten WebGL under the 2D HUD into `explainer-canvas` so scaled iframe previews and headless screenshots composite towers (transparent 2D over WebGL otherwise paints black in captures only).

## Lab integration

- Vite serves vendored demos under `BASE_URL/vendor/explainer-video/…`.
- Lab iframe `src` is built only from allowlisted style ids (`src/lib/demo-url.ts`).
- Transport controls drive the real `ExplainerStage` via same-origin `STAGE` / `seekTo`.