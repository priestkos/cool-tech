# Software-GPU WebGPU verification

## Result on this Cloud Agent VM (2026-12-29)

**Failed** — headless Chromium did not produce non-black/non-empty Living Materials frames.

| Path | Adapter | Outcome |
| --- | --- | --- |
| SwiftShader (`--use-webgpu-adapter=swiftshader`) | `architecture: swiftshader` | Adapter present; WGSL pipeline errors (`Instance dropped in popErrorScope`, `GPUPipelineError`). App shows fallback or a cleared white canvas. |
| Lavapipe (`VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json`, Vulkan ANGLE) | `no adapter` in probe | Canvas stays hidden; no render. |
| Default `--enable-unsafe-webgpu` only | `navigator.gpu` false on `about:blank`; adapter on `https://` origins | Fallback: external instance dropped. |

Upstream `tests/scene.html` on the pinned commit (`a3504fe`) with SwiftShader also yields a **white** framebuffer (mean RGB ≈ 255) after 25s — not a lab-only regression.

## Commands used

```bash
cd apps/living-materials-lab
bun run build
bun run capture:software-gpu   # writes /opt/cursor/artifacts/living-materials-lab-webgpu-verify.json
```

Chromium: `/opt/google/chrome/chrome` with args from `scripts/software-chromium-args.ts` (prefers Lavapipe ICD when installed).

## Artifacts

See `/opt/cursor/artifacts/living-materials-lab-webgpu-verify.json`, failure screenshots `living-materials-lab-*.png`, and `living-materials-lab-software-gpu.webm` (fallback UI only).

Hardware WebGPU browsers should render normally; this lab is static client-side only.