# OpenBone Player Lab — plan

## Goal

Single-user offline lab on real `@openbone/player@0.4.13`: embed `<openbone-player>`, switch knight/walker/button rigs, drive state machines and animations, playback/audio buses, renderer toggle, About panel.

## MVP (in scope)

- Vite + React + shadcn; `definePlayerElement()`; local v0.4.13 example rigs with hash verification
- Rig switcher, SM vs animation mode, inputs/triggers, skins (default only), play/pause/speed/mute/buses
- WebGL default + Canvas 2D option; event log; accessible controls
- Bun tests on real packages; tracking JSON; PR with screenshot + video

## Out of scope

- Editor, bundle/esbuild path, extra skins, Windswept/slot examples, CDN fetches

## Stack

Bun, Vite 8.3.5, React 19.3.1, shadcn base-mira, `@openbone/player@0.4.13` (ESM, not `/bundle`).

## Tasks

1. Scaffold app + exact pins + age verify
2. Fetch/commit examples from tag v0.4.13
3. Lab UI + vite `optimizeDeps.exclude` for quickjs-emscripten
4. Tests + README + THIRD_PARTY_LICENSES + tracking
5. Browser smoke + PR artifacts