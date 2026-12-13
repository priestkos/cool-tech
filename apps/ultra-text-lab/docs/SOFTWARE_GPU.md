# Software GPU verification

Captures for this lab use Playwright Chromium with:

- `--enable-unsafe-webgpu`
- `--ignore-gpu-blocklist`
- `--enable-gpu`

On Linux CI VMs this typically binds a **Lavapipe / llvmpipe-class** WebGPU adapter (software rasterization), not a discrete GPU.

## SwiftShader note

`--use-angle=swiftshader` + `--enable-unsafe-swiftshader` was tested and **fails** for `ultra-text@1.3.0` on Three.js `0.187.0`: `DomText` reports non-zero `glyphs` and the render loop hits ~60 fps, but `canvas.toBlob()` is entirely black (`max` luma 0). Do not use that path for PR screenshots.

Evidence scripts reject all-black frames and require non-zero glyphs plus visible contrast (`max` luma ≥ 18 on the WebGPU canvas via `toBlob` decode).