# Motion Previs Stage Lab — plan

## Goal

Ship a static cool-tech demo of the real [ComfyUI Motion Previs Studio](https://github.com/navarisun1982/comfyui-motion-previs-studio) (vendored at `953c80f`), with mocked ComfyUI and no runtime network.

## MVP (in scope)

1. 3D stage + asset library (vendored catalog + `public/models`)
2. Motion presets + 24 fps timeline play/scrub
3. Cinema lens controls
4. Clay / Depth / OpenPose pass previews
5. ShotSpec JSON export
6. Mock “Render with ComfyUI” payload panel

## Out of scope

- Electron desktop, live ComfyUI bridge, Ollama/LLM proxies, GitHub auto-update
- Image/Text-to-3D generation against a real ComfyUI server

## Stack

- Bun + Vite 6 (app `vite.config.ts`, root `vendor/upstream`)
- Vendored upstream React 19 / Three.js / Zustand / Zod

## Tasks

- [x] Vendor upstream at pinned commit
- [x] Lab patches (`src/lab/`, comfy mock, banner)
- [x] Bun lock + age audit
- [x] Tests (ShotSpec, trajectory, mock payload)
- [x] Build + browser smoke + PR media