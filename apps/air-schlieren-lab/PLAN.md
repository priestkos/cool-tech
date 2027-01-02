# Air Schlieren Lab — plan

## Goal

Ship a static WebGPU lab that showcases CyrisXD **Air** schlieren imaging: mock heat plume by default, optional live webcam with the real upstream compute shader.

## Single-user MVP

- Mock mode: dot pattern canvas + simulated warm plume (no camera).
- Live mode: request camera on user action; run vendored `gpu.js` tracker; stop tracks on exit.
- Controls: sensitivity, dot density, color map, pause, PNG snapshot.
- Short "how Schlieren works" copy panel.
- Relative `base: "./"` for Cloudflare Pages.

## Out of scope

- Phone upload server (`start.py`), second-screen popout, video upload, recording WebM, calibration UX from full Air.

## Stack

- Bun + Vite 8.3.7+ + React + shadcn minimalist + TypeScript.
- Vendored upstream: `vendor/air/gpu.js` @ `ebbaf58492e1415486a7099f2a957d4de485ba9c`.
- Ported render/simulation from `air.js` into `src/lib/air/engine.ts`.

## Tasks

1. Scaffold app, shadcn, vendor gpu.js + LICENSE.
2. Implement `AirEngine` loop (mock + camera paths).
3. React UI: viewport, controls, explainer.
4. Tests, lockfile audit, software-GPU capture, tracking + catalog.

## Deferred

- Full Air calibration wizard, multi-device picker, explain() candle diagrams.