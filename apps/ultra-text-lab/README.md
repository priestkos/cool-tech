# Ultra-Text Lab

Static lab for [`ultra-text@1.3.0`](https://www.npmjs.com/package/ultra-text) (MIT) on Three.js `0.187.0`: live HTML/CSS source becomes WebGPU 3D text, with presets, a stress slider, and a render-path readout. Layout uses pinned `@chenglou/pretext@1.0.0`. The lab imports the npm package. See `UPSTREAM.md`.

## Run

```bash
cd apps/ultra-text-lab
bun install
bun run dev
```

`DomText` uses `textBackend: 'auto'`. Text and style edits go through DOM APIs in `src/lib/dom-source.ts`. A browser without WebGPU does not start the text scene.

## Software GPU

Capture scripts use Chromium with `--enable-unsafe-webgpu`, `--ignore-gpu-blocklist`, and `--enable-gpu` (Lavapipe-class on Linux CI). `--use-angle=swiftshader` has produced all-black `canvas.toBlob()` frames while glyph counts and frame time still look healthy. Details and the luma check are in `docs/SOFTWARE_GPU.md`.

## Scripts

- `bun test` — presets, stress text, render path, timing, capability, luminance
- `bun run typecheck`
- `bun run build`
- `bun run smoke`
- `bun run audit:lockfile`
