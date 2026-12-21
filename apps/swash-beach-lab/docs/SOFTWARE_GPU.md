# Software WebGPU captures (Swash Beach Lab)

Swash’s three.js materials need **more than 16** `maxSampledTexturesPerShaderStage`. Chromium’s **Dawn SwiftShader** WebGPU fallback reports **16** and the sim never reaches `window.__ready`.

## 1. Mesa Lavapipe (Vulkan) on this VM

Packages: `mesa-vulkan-drivers`, `vulkan-tools`.

| Item | Value |
|------|--------|
| ICD path | `/usr/share/vulkan/icd.d/lvp_icd.json` |
| Loader filter | `VK_LOADER_DRIVERS_SELECT=*lvp*` |
| Device (vulkaninfo) | `llvmpipe (LLVM 20.1.2, 256 bits)`, `vendorID=0x10005`, `PHYSICAL_DEVICE_TYPE_CPU` |
| **Vulkan** limit | `maxPerStageDescriptorSampledImages = **1000000**` |

Full capture: `docs/vulkaninfo-lvp-summary.txt` (from `xvfb-run … vulkaninfo` with only the LVP ICD).

So **Lavapipe is available and capable** at the Vulkan layer on this machine.

## 2. Forcing Chromium Dawn/WebGPU onto Lavapipe (attempted, failed)

Environment (all runs):

```bash
export VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json
export VK_LOADER_DRIVERS_SELECT='*lvp*'
export MESA_VK_DEVICE_SELECT=10005:0   # optional, same device
# No --use-angle=swiftshader; no forceFallbackAdapter: true
```

Chrome binary: `/opt/google/chrome/chrome` (154.x), via Playwright launch — **not** `/usr/local/bin/google-chrome` (SwiftShader WebGL wrapper).

### Chromium flag sets tried

Each set also included `--enable-unsafe-webgpu`, `--ignore-gpu-blocklist`, `--no-sandbox`, `--disable-gpu-sandbox` where applicable:

| Name | Extra / distinguishing flags |
|------|------------------------------|
| `vulkan-native` | `--enable-features=Vulkan`, `--use-vulkan=native` |
| `vulkan-native+angle-vulkan` | above + `--use-angle=vulkan` |
| `graphite-dawn-vulkan` | `--enable-features=Vulkan,GraphiteDawnVulkan`, `--use-vulkan=native`, `--use-angle=vulkan` |
| `full-angle-vulkan-stack` | `--enable-features=Vulkan,DefaultANGLEVulkan,VulkanFromANGLE,GraphiteDawnVulkan,webgpu_on_vk_via_gl_interop` |
| `disable-swiftshader-fallback` | `--disable-features=AllowSwiftShaderFallback`, `--disable-software-rasterizer` |
| `hide-chrome-icd` | Renamed `/opt/google/chrome/vk_swiftshader_icd.json` (test only; **still** SwiftShader WebGPU) |

### WebGPU adapter result (every configuration above)

Logged via `navigator.gpu.requestAdapter()` + `adapter.requestDevice()` on `http://127.0.0.1:5180/`:

| Field | Value |
|-------|--------|
| `adapter.info.vendor` | `google` |
| `adapter.info.architecture` | **`swiftshader`** |
| `adapter.info.device` | `""` |
| `adapter.info.description` | `""` |
| `limits.maxSampledTexturesPerShaderStage` | **16** |

Swash: `window.__ready` stays **undefined**; console shows fragment-stage sampled-texture counts **17** and **20** exceeding limit **16**.

ANGLE log (representative): `Preferred device ICD not found. Using default physicalDevice instead.` (`vulkan_icd.cpp`) — even with LVP-only `VK_ICD_FILENAMES`, **Dawn/WebGPU does not adopt the Lavapipe adapter** on this image.

## 3. Conclusion for this cloud VM

- **Vulkan + Lavapipe**: OK (`maxPerStageDescriptorSampledImages` ≫ 16).
- **Chromium Dawn WebGPU**: still **SwiftShader** (`maxSampledTexturesPerShaderStage = 16`) under all tested `VK_ICD_*` + `--use-vulkan=native` / `--enable-features=Vulkan*` combinations.

Passing captures require a host where `adapter.info.architecture` is **not** `swiftshader` and `maxSampledTexturesPerShaderStage > 16` (hardware GPU or a Chrome build/image where Dawn selects Vulkan/Lavapipe for WebGPU).

## 4. Re-run probe / capture locally

```bash
cd apps/swash-beach-lab
bun scripts/probe-lavapipe-webgpu.ts   # adapter limits only
LAB_URL=http://127.0.0.1:5180 bun run capture:docs
```