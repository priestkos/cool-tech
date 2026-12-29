# Living Materials Lab — plan

## Goal

Static Vite + React shell around vendored **living-materials** @ `a3504fe`: `createStage`, `forms`, materials, fields, environments — interactive playground for Cloudflare Pages.

## MVP (in)

- Vendored upstream `src/` pruned by import graph + worker + all material modules.
- Controls: word (`forms.text`), form picker, material type/preset, environment, field toggles; pointer touch via upstream stage.
- WebGPU fallback notice without breaking layout.
- `bun test`, build, lockfile age audit, root index script.
- Software-GPU capture script + honest docs when CI VM cannot render WGSL.

## Out of scope

- `studio/`, `rig/`, `examples/`, npm package publish, API keys, deploy wiring.

## Stack

Bun + Vite 8 + React 19 + Tailwind/shadcn; upstream plain ESM WebGPU (no Three.js).