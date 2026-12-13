# Gaussian Splat Lite Lab — plan

## Goal

Single-user static Vite lab that demonstrates **Gaussian Splat Lite** (`gaussian-splat-lite@1.11.1`): bundled and user-loaded splats, WebGPU/WebGL2 toggle, RAD streaming LOD, and in-browser PLY/SPZ → RAD/SOG conversion.

## MVP (in scope)

1. Scene picker: procedural bundled `orbital-lab` PLY + static RAD stream + drag/drop & file picker for PLY/SPZ/SOG/RAD.
2. Backend toggle (`WebGPURenderer` vs `forceWebGL`), FPS + splat count + WebGPU availability badge.
3. Streaming LOD view with live `RadStreamScheduler.stats` (load progress, visible splats, loading chunks).
4. Converter panel using `gaussian-splat-lite/converter` with progress, output size, download (COOP/COEP).
5. Orbit + fly camera, PNG screenshot.

## Out of scope

- Bubble Portals / 2.0 shader modifiers (not in 1.11.1).
- LCC2, neural denoiser, SDF edits, runtime third-party fetches.

## Stack

- **Bun + Vite 8 + React 19 + shadcn (base-mira)** — matches monorepo demos.
- **gaussian-splat-lite@1.11.1 + three@0.187.0** — pinned upstream.
- **Build-time** `gsl-build-rad` on generated binary PLY → `public/assets/orbital-lab.rad`.

## Tasks

1. Scaffold app, `bunfig.toml`, lockfile age audit.
2. Asset scripts + `UPSTREAM.md` + tracking JSON.
3. `SplatLabEngine` (viewer + streaming + stats).
4. React shell: picker, HUD, converter, controls.
5. Unit tests; typecheck/build; browser smoke + docs artifacts.

## Deferred

- SOG streaming prebuild (`lod-meta.json`) — RAD stream covers streaming MVP; converter can emit SOG from user files.