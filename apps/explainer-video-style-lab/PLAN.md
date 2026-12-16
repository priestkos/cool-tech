# Explainer Video Style Lab — plan

## Goal
Single-user lab to browse all vendored doorlessai explainer-video presets, play real demo scenes, scrub time, toggle aspect, and export short WebM clips.

## MVP (in scope)
- Style picker with station grouping, search, palette/duration metadata (132 styles).
- Same-origin iframe loading real `docs/demos` pages with lab transport (`?capture=1&hud=0`).
- Play/pause, scrub, restart, 16:9 / 9:16.
- WebM export via MediaRecorder with WebGL + 2D composite when needed.
- Unit tests for catalog/filter/state; Playwright smoke + software-GPU docs captures.

## Out of scope
- Upstream CLI, TTS, Playwright render pipeline, MCP, or scene edits.
- API keys and third-party runtime fetches.

## Stack
- Bun + Vite 8.3.5 + React 19 + shadcn/base-ui + Tailwind 4.
- Vendored explainer-video static runtime under `public/vendor/explainer-video/`.

## Tasks
1. Vendor pinned commit assets + `UPSTREAM.md`.
2. React lab shell + iframe bridge to `window.STAGE` / `seekTo`.
3. Tests, smoke, production-base verification, docs captures.
4. Tracking record + PR evidence.