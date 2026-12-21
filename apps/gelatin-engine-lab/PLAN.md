# Gelatin Engine Lab — Plan

## Goal

Ship a static Vite lab that demonstrates real `@gelatin/engine@1.7.3` field materials, multi-backend rendering, CPU displacement fallback, spatial constraints, and PNG export.

## Single-user MVP

- Field graph editor with live recompile and code inspector (WGSL / GLSL / CPU `toString()`).
- Preset scenes: water, studio primitives, terrain, constraints studio.
- Renderer switcher (WebGPU / WebGL 2 / software) with strict backend and honest displacement labeling.
- PNG export with backend metadata.

**Out of scope:** WASM kernels, CLI, server API, authentication, upstream source vendoring.

## Stack

- **Bun + Vite 8.4.4 + React 19 + shadcn (base-mira)** — matches monorepo demos; Vite static deploy with `base: './'`.
- **@gelatin/engine@1.7.3** — real engine from npm (zero runtime deps).

## Tasks

1. Compliance: `bunfig.toml`, lockfile age audit, `UPSTREAM.md`, tracking JSON.
2. Core libs: material presets, scene builders, displacement bake, constraints, backend helpers.
3. UI: responsive shell, viewer host, inspector tabs, uniform controls.
4. Tests: preset compile, constraints, backend messaging, PNG metadata mocks.
5. Playwright smoke + doc captures on software GPU.

## Deferred

- Cloudflare Pages deploy wiring (optional per AGENTS.md).
- Extra SDF / gear constraint demos beyond toggles.