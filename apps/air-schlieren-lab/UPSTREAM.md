# Upstream: Air

| Field | Value |
|-------|--------|
| Repository | https://github.com/CyrisXD/Air |
| Commit | `ebbaf58492e1415486a7099f2a957d4de485ba9c` |
| Committed (UTC) | 2026-12-30T05:31:38Z |
| License | MIT (`vendor/air/LICENSE`) |
| Live demo | https://air.sudolabs.nz |
| Vendored path | `vendor/air/gpu.js` |

## Vendored files

Only `vendor/air/gpu.js` and `vendor/air/LICENSE` are kept. That file contains the real WebGPU compute shader and `createTracker()` from upstream.

## Patches

| File | Change |
|------|--------|
| `vendor/air/gpu.js` | Appended `export { createTracker }` so Vite can import the module. Shader code unchanged. |

## Ported (not vendored wholesale)

Simulation, dot grain, and schlieren rendering logic from `air.js` at the same commit are reimplemented in `src/lib/air/engine.ts` to integrate with React controls. Behavior matches upstream mock/demo and `render()` paths.

## Reference

- X announcement: https://x.com/sudo_overflow/status/2138150049863307558

This lab is an independent demo; it is not affiliated with CyrisXD or sudo labs.