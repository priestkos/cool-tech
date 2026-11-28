# Citygen Town Lab — plan

## Goal

Single-page offline lab on npm `citygen@0.1.0`: seed + five town characters, shadcn controls, zoning overlay, cameras (including main-road fly-through), data panel with minimap, PNG/JSON export and shareable seed URLs.

## MVP scope

- Bun + Vite + React + TypeScript + shadcn/ui + three.js
- Real `generateCity` / `buildRoadMeshes` / `buildBuildingMeshes` (no vendored generator)
- Bun tests: determinism, characters, zoning, URLs, export, zero fetch in core path
- Playwright smoke: desktop + mobile, no external requests

## Out of scope

- Forking upstream demo source, Cloudflare deploy, multiplayer

## Stack

- **citygen 0.1.0** — procedural data + meshes
- **three 0.169.0** — WebGL (peer dep, pinned in monorepo)
- **Vite 8.3.5** — dev/build
- **shadcn (base-mira)** — controls chrome

## Tasks

1. Scaffold app under `apps/citygen-town-lab/`
2. Viewport + mesh slot toggles (paint / walk / buildings)
3. Controls + URL sync
4. Zoning overlay + legend + stats + minimap
5. Tests, smoke, README, tracking record, PR artifacts