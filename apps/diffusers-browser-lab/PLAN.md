# Diffusers.js Browser Lab — plan

## Goal

Single-user static Vite lab demonstrating **@huggingface/diffusers@0.0.1-preview.1**: WebGPU diagnostics, checkpoint picker, prompt-to-image workbench with real load/generate progress, and an IndexedDB gallery — no fake generators.

## MVP (in scope)

1. WebGPU + `DiffusionPipeline.checkAvailability` diagnostics.
2. Text-to-image checkpoint selector (default: smallest footprint — Bonsai 1-bit); optional fast LoRA presets where supported.
3. Workbench: prompt, seed, size, steps, guidance; Load / Generate / Cancel / `dispose()`; download progress + denoise timing.
4. IndexedDB gallery with view, download, copy settings, delete.
5. Responsive layout; `import.meta.env.BASE_URL` for assets.

## Out of scope

- Video/music pipelines in the primary UI (listed but not required for MVP smoke).
- Hugging Face token persistence (Ideogram gated: optional runtime token field only).
- Vendoring upstream npm package (use registry install).

## Stack

- **Bun + Vite 8.4.4 + React 19 + shadcn (base-mira)** — monorepo demo convention.
- **@huggingface/diffusers@0.0.1-preview.1** — real WebGPU diffusion.

## Tasks

1. Scaffold, pins, lockfile age audit, `UPSTREAM.md`, tracking JSON.
2. Lib: checkpoints, params, WebGPU format, progress/timing reducers, gallery store.
3. React shell + client-only dynamic imports of diffusers.
4. Unit tests; typecheck/build; browser smoke + Lavapipe docs capture.

## Deferred

- Full edit/reference-image flows for Qwen-Image.
- CPU offload toggle UX (library supports `enable_model_cpu_offload`).