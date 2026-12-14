# NeDO Sim Lab

Static lab around vendored [NeDO-Web-Sim](https://github.com/scottstts/NeDO-Web-Sim) `0.1.0` (commit `0f97986`, Apache-2.0). The Atelier and Gelée example scenes run from `vendor/NeDO-Web-Sim/` with scene tabs, a precision control, collider toggles, and frame-time readout. Simulation code is the upstream source. See `UPSTREAM.md`.

## Run

```bash
cd apps/nedo-sim-lab
bun install
bun run dev
```

Both scenes create a `THREE.WebGPURenderer`. Open the lab in current Chrome, Edge, or Safari. If `shader-f16` is missing, a requested `f16` precision drops to FP32. Weights are the vendored `nedo-2026-12-05` files under `vendor/NeDO-Web-Sim/assets/weights/` (not a CDN fetch at runtime).

`resolveRuntimePath` can select a `cpu-ref` backend when WebGPU is absent and the CPU fallback is preferred. The scene notes that path may be too slow for a full scene.

## Scripts

- `bun test` — lab helpers under `src/lib` (capability path, not the solver)
- `bun run typecheck`
- `bun run build`
- `bun run smoke`
- `bun run audit:lockfile`
