# Bones Scene Lab — plan

## Goal

Static Vite lab around real Bones **v0.10.0** Blood-built browser demos (meadow, town, terrain, foliage via terrain, sky via flight), with scene picker, text-recipe reload, seed control, and FPS readouts.

## MVP

- Blood-built WASM scenes under `public/scenes/` (meadow, town_demo, terrain_demo, start_flight).
- React + shadcn shell: scene picker, editable recipe panel, seed, iframe viewer, FPS/frame-time from `bones.perf()`.
- `UPSTREAM.md`, tracking JSON, lockfile audit, Playwright smoke on software GPU.

## Out

- Custom Blood game sources in-repo, live deploy requirement if size blocks Pages, API keys, server runtime.

## Stack

Bun, Vite 8.3.7+, React 19, Tailwind/shadcn — lab chrome only; 3D is upstream WASM + host.js.

## Tasks

1. Blood toolchain build of four browser targets; copy artifacts; meadow `input` dep patch documented.
2. Lab UI + scene registry tests.
3. Smoke capture + PR media.