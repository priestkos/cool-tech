# ImmersiveMap Web Lab — plan

## Goal

Single-user MVP lab around `@artembobkin/immersive-map@0.7.0`: real WebGPU globe/map, fly-to presets, terrain and building toggles, GeoJSON zone overlay, decluttered pins, and honest WebGPU status.

## MVP (in scope)

- Vite + React + Tailwind static app under `apps/immersive-map-lab/`
- Live map mount, globe vs flat via `ImmersiveMapSettings.globe`
- Fly-to Matterhorn, Manhattan, Rome, overview reset
- `groundRelief` and `buildingExtrusion` toggles
- GeoJSON layer register + editor validation
- Pins with canvas avatars and selection list
- Unit tests for presets, GeoJSON, pins, capability; Playwright smoke + software-WebGPU capture in `docs/`

## Out of scope

- Custom map renderer, API keys, video export, deploy wiring beyond static build

## Stack

- Bun, Vite 8, React 19, Tailwind 4 — matches cool-tech demos
- `@artembobkin/immersive-map@0.7.0` only upstream engine

## Deferred

- Local PMTiles fixture (use hosted tiles; document offline path in README)
- shadcn component library (minimal custom UI for speed)