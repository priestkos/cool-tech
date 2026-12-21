# Software WebGPU captures (Swash Beach Lab)

Swash’s three.js materials require **more than 16 sampled fragment textures** per stage. Chromium’s **SwiftShader** WebGPU fallback exposes `maxSampledTexturesPerShaderStage: 16`, so the sim fails during pipeline creation and `window.__ready` never becomes true.

## Flags that work for lighter WebGPU demos here

```text
--enable-unsafe-webgpu
--ignore-gpu-blocklist
--enable-gpu
--use-gl=angle
--use-angle=gl
```

Install Mesa Vulkan (`mesa-vulkan-drivers`) and prefer Lavapipe (`lvp_icd.json`) for **Vulkan** workloads. On this cloud image, **Dawn/WebGPU still selects SwiftShader** even when ANGLE uses llvmpipe via Vulkan.

## Do not use for Swash verification

- `--use-angle=swiftshader` / the VM’s `/usr/local/bin/google-chrome` wrapper (`--use-angle=swiftshader-webgl`) — WebGPU remains capped at 16 textures.

## Success criteria

Captures must show beach, surf, sand, and rocks with non-black luma checks (`scripts/verify-canvas-luminance.ts`). Use a browser whose WebGPU adapter reports **>16** sampled textures (hardware GPU or Lavapipe-backed Dawn when available).