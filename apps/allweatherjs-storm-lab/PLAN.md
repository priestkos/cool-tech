# AllWeatherJS Storm Lab — plan

## Goal

Single-user interactive valley demo that exercises vendored **AllWeatherJS 0.2.1** (`4876307`) — storm-front scrubbing, live wind/precip/season, branching lightning + stereo thunder, and wetness/runoff readouts — as a static Vite app under `apps/allweatherjs-storm-lab/`.

## MVP (in scope)

- Vite + React + shadcn controls over a Three.js valley scene using real upstream modules (`createStormFront`, `createWeather`, `createLightning`, `createWeatherSound`, `createLeafRunoff`, valley demo stack).
- WebGPU with WebGL 2 fallback; backend label in UI.
- Unit tests for storm-front mapping, control patches, thunder delay/pan.
- Playwright smoke + software-GPU captures for PR.

## Out of scope

- Woodland/leaf views, weather glass, upstream URL sharing, npm publish of AllWeatherJS, merge to main.

## Stack

- **Bun** install with `minimumReleaseAge = 259200`.
- **Vite 8.4.4**, **three@0.187.0**, React 19 + shadcn minimalist UI.
- Vendored upstream at `vendor/allweatherjs/` (import-graph pruned).

## Deferred

- Cloudflare Pages deploy wiring at monorepo root (optional later per AGENTS.md).