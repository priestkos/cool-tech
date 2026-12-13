# img-auto-parallax Lab — Plan

## Goal

Single-user lab demonstrating the real `img-auto-parallax@0.3.2` Web Component: gallery, drag-drop, depth view, triggers, sliders, WebGPU/WebGL badge, precompiled fallback, and HTML snippet copy — all on-device, no network at runtime.

## MVP scope

- Bun + Vite + React + shadcn shell; exact `img-auto-parallax@0.3.2`
- Gallery of committed JPGs with plain `<img>` side-by-side
- Drop zone for user photos (object URLs, on-device)
- `view="depth"` toggle; strength / focus-blur sliders; mouse/scroll/gyro trigger toggles
- Backend badge from element `stats.renderer` + `hasWebGpu()`
- WebGL fallback card with committed `src-depth` depth PNG
- Copy HTML snippet button
- Unit tests: triggers, sliders, badge, snippet
- `tracking/img-auto-parallax-lab.json`, `UPSTREAM.md`, `lockfile-age-audit.json`, docs media

## Out of scope

- Clean-room parallax, vendored library source, APIs, CDN model loads
- img-auto-parallax versions other than 0.3.2

## Stack

Vite 8 + React 19 + shadcn (minimalist) + `vgpu/client` wgsl plugin; models/WASM served from `node_modules` via Vite.

## Deferred

- `img-auto-parallax-build` precompute in CI (using synthetic committed depth map instead)