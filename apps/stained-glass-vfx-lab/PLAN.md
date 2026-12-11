# Stained Glass VFX Lab — plan

## Goal

Browser lab around the real **iamtechartist/stained-glass-game-vfx** sequence (pin `594dfa8`), with timeline controls inherited from upstream, per-effect toggles, backend badge, and audio mute.

## MVP

- Vendored upstream at `vendor/stained-glass-game-vfx/` (+ thin `lab-integration.js` read from `beats()`)
- React/shadcn shell: iframe to bundled demo, effect toggles, WebGPU/WebGL2 badge, `?webgl` link
- Unit tests for timeline/speed/mute/toggle/backend helpers; lockfile age audit
- Static Vite MPA build; screenshot + video under `docs/`

## Stack

Bun, Vite 7.3.8, React 19, TypeScript, shadcn minimalist, `three@0.187.0` (exact).

## Deferred

- Automated Playwright GPU matrix in CI