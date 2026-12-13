# Software WebGPU capture

Verification artifacts under `docs/` are produced with Playwright + system Chromium and:

- `--enable-unsafe-webgpu`
- `--ignore-gpu-blocklist`
- `--enable-gpu`

`capture:docs` and `smoke` fail if the map canvas mean luminance stays near zero (all-black frame).

SwiftShader (`--use-angle=swiftshader`) is intentionally avoided; it previously yielded black WebGPU output for map demos in this monorepo.