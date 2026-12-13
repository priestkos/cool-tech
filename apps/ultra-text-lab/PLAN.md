# Ultra-Text Lab — plan

## Goal

Static Vite lab around real `ultra-text@1.3.0`: live HTML/CSS source → WebGPU 3D text, presets, stress slider, render-path readout from library stats, software-GPU verification captures.

## MVP (in)

- `DomText` capture with `textBackend: 'auto'`, SVG + emoji via real options; orbit camera and FPS/ms telemetry.
- Presets (heading, paragraph, UI panel w/ emoji/SVG), live text/style editing via safe DOM APIs (no `innerHTML`).
- Unit tests for presets, stress text, render-path helpers, timing, WebGPU capability state, canvas luminance check.
- `bun test`, typecheck, build, lockfile age audit; smoke + docs capture on **software WebGPU** (SwiftShader + `--enable-unsafe-webgpu`).
- Screenshot + video under `docs/`; tracking JSON; one PR.

## Out of scope

- `ultra-text@1.4.0`, custom renderer, CDN fonts, deploy index script (static app).

## Stack

Bun + Vite 8 + React 19 + Tailwind chrome; Three.js 0.187.0 + `ultra-text@1.3.0`.