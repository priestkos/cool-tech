# WeedsJS Meadow Lab — plan

## Goal

Static Vite + React lab around vendored **maxliebscher/WeedsJS** @ `538864c` (0.14.0): biome/crop/grass picker, seed & density, wind, LOD views, rolling-ball contact, WebGPU/WebGL2 badge.

## MVP

- Vendored `src/` + adapted upstream `lab/controls.js`, `plots.js`, `horizon.js`, tuning core.
- React + shadcn shell; `createMeadowRunner` drives real WeedsJS fields.
- Unit tests for lab state, wind, ball contact, rebuild rules; Playwright smoke + software-GPU docs.
- `UPSTREAM.md`, `lockfile-age-audit.json`, `tracking/weedsjs-meadow-lab.json`.

## Stack

Bun, Vite 8.4.3, React 19, Tailwind/shadcn, three 0.187.0 from npm, WeedsJS 0.14.0 vendored.

## Deferred

Wide terrain (`?wide`), multi-plot comparison grid, upstream diagnostic map modes, example.html study link.