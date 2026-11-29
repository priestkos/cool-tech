# OpenVector Trace Lab — Plan

## Goal

Local offline lab around the real OpenVector v0.1.6 browser WASM editor: fixtures, compare slider, path view, VTracer/ImageTracer baselines, and About — not a clean-room tracer.

## Single-user MVP

In scope: official `/app/` editor (built from tag v0.1.6), COOP/COEP on `/app/`, fixture load via `importImages` + `open_images`, React shell (compare, paths, baselines, about), Bun tests with npm `openvector@0.1.6`, tracking JSON, PR screenshot + video.

Out of scope: engine patches, npm 0.1.7/main, cloud deploy, esbuild in lab lockfile.

## Tasks

1. Build official `web/` editor; commit `public/app/` (beacon stripped).
2. Scaffold Vite/React/shadcn with exact pins and isolation headers.
3. Lab shell: editor iframe, fixtures panel, PNG/SVG compare, path viewer, baseline tracers.
4. Tests, README, THIRD_PARTY_LICENSES, tracking record.

## Stack

- Bun + Vite 8.3.5 + React 19.3.1 + shadcn
- Vendored OpenVector editor at `/app/`
- `openvector@0.1.6` (tests only), `@visioncortex/vtracer@1.0.0-alpha.4`, `imagetracerjs@1.2.6`

## Deferred

Cloudflare Pages deploy, automated Playwright CI for full editor trace.