# Procedural Gems Lab — Plan

## Goal

Offline lab around real `procedural-gems@0.2.0`: picker, WebGL2 refraction viewer, scroll-morph via `mountGem`, PNG export.

## MVP scope

- Mineral / cut / seed / environment controls wired to `Gem` and `gem.set`
- Single Three.js WebGL2 orbit viewer with ACES tone mapping
- Scroll-morph section with `mountGem` stops (CSS fallback on failure)
- PNG export via `createSnapshotter` / `download`
- About/credits panel; keyboard-friendly labelled controls
- Bun tests against real package exports

## Out of scope

- `mountCave` / WebGPU cave path
- `createPhysicalMaterial` as primary viewer
- Vendoring or patching procedural-gems

## Stack

Bun + Vite 8.3.5 + React 19.3.1 + TS 6.0.3 + shadcn minimalist + three@0.187.0 + procedural-gems@0.2.0

## Tasks

1. Scaffold + exact pins + bun.lock
2. Gem viewer + picker UI
3. Scroll-morph showcase
4. Export + tests + README + tracking JSON
5. Browser smoke + PR artifacts