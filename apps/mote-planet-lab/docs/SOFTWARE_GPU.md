# Software WebGPU verification (Mote Planet Lab)

Probed **2026-12-25** on the Cursor cloud Linux VM with `/opt/google/chrome/chrome` (headless) and SwiftShader WebGPU flags from `scripts/software-chromium-args.ts`.

## Adapter probe (`docs/webgpu-probe.json`)

| Field | Value |
| --- | --- |
| `adapter.info.vendor` | `google` |
| `adapter.info.architecture` | **`swiftshader`** |
| `maxComputeWorkgroupStorageSize` | 32768 |
| `maxBufferSize` | 1,073,741,824 (1 GiB) |
| `maxStorageBufferBindingSize` | 1,073,741,824 |

**Present:** `subgroups`, `float32-filterable`, `timestamp-query`, and other baseline features.

**Missing for mote:**

- `atomic-vec2u-min-max`
- `texture-formats-tier1`

Mesa Lavapipe ICD is **not** installed (`/usr/share/vulkan/icd.d/lvp_icd.json` absent); no Lavapipe probe was recorded.

## Page results (served at `/apps/mote-planet-lab/`)

| URL | Rendered planet? | Message |
| --- | --- | --- |
| default | No | mote “about” page: lacks 64-bit atomics and texture-formats-tier1 |
| `?room=1` | No | Same (feature check runs before store sizing) |
| `?scene=marbles` | No | Same |

Evidence: `docs/mote-planet-lab-unsupported-*.png`, `docs/mote-planet-lab-walkthrough.webm`, `docs/capture-summary.json`.

**Status:** visual verification **failed/blocked** on software GPU in this environment; a desktop GPU with the required WebGPU features should render the planet.