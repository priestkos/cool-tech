# Daedala Sim Lab — plan

## Goal

Static Vite + React lab around vendored **metavert-io/daedala** @ `e667cee` (v0.1.5): scene picker over real upstream hello / growth / destruction / erosion examples, live GPU playback (or baked cache), parameters, transport controls, backend/FPS HUD.

## MVP

- Scene catalog with upstream titles/descriptions; iframe viewers for each pack’s real `web/src/main.js`.
- Lab shell: play/pause/restart, scene switch, param sliders mapped via `postMessage`, WebGPU vs WebGL2 badge.
- `bake-all.mjs` at build time for pack data; unit tests for catalog/state/backend; Playwright smoke + software-GPU docs capture.
- `UPSTREAM.md`, `lockfile-age-audit.json`, `tracking/daedala-sim-lab.json`.

## Stack

Bun, Vite 8.4.5, React 19, Tailwind/shadcn; vendored Daedala `src/` + three.js 0.187.0 from npm.

## Deferred

Full in-browser re-bake on param change, extra examples (sand/wind/liquid-lab), Cloudflare deploy tuning.