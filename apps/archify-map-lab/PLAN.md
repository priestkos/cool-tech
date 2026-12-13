# Archify Map Lab — plan

## Goal

Bun + Vite lab around vendored Archify v3.3.5 (`9045d283…`): fixture gallery, JSON editor with real `validate --json` repair receipts, Architecture Delta, downstream trace, responsive layout.

## MVP (in)

- Vendored `vendor/archify` (Apache-2.0) with checked-in architecture fixtures (MCO runtime map, web app, production deployment, drilldown overview, checkout base/head).
- Local Bun API wrapping Archify CLI via fixed argv (`node …/archify.mjs validate|render`) — no shell, strict size limits, owned temp dirs.
- React UI: gallery, Monaco-style textarea editor, pass/fail badge + receipt panel, delta table, trace panel, sandboxed diagram `srcDoc` with component click → trace.
- Unit tests for fixtures catalog, repair-receipt adapter, delta rows, graph trace; `bun test`, typecheck, build; browser smoke at 1440×900 and 390×844; docs screenshot + video.
- `tracking/archify-map-lab.json`, `UPSTREAM.md`, `lockfile-age-audit.json`; PR with media. Listed in `scripts/make-index.mjs` PENDING (process backend).

## Out of scope

- Clean-room renderer, live third-party APIs, Cloudflare deploy wiring, merging.

## Stack

Bun 1.4 + Vite 8 + React 19 + Tailwind 4; Archify v3.3.5 vendored; Playwright smoke/capture.