# Upstream: img-auto-parallax

| Field | Value |
| --- | --- |
| Package | `img-auto-parallax@0.3.3` (exact pin) |
| Published (npm) | 2026-12-10T06:59:29.223Z |
| Git tag / commit | `v0.3.3` → `8546ae7878` (org: [made-in-common/img-auto-parallax](https://github.com/made-in-common/img-auto-parallax)) |
| Repository | https://github.com/made-in-common/img-auto-parallax |
| Playground | https://img-auto-parallax.vercel.app |
| Code license | MIT ([LICENSE.md](https://github.com/made-in-common/img-auto-parallax/blob/main/packages/img-auto-parallax/LICENSE.md)) |
| Bundled depth models | Apache-2.0 ([models/NOTICE.md](https://github.com/made-in-common/img-auto-parallax/blob/main/packages/img-auto-parallax/models/NOTICE.md)) |
| Launch reference | https://x.com/antfu7/status/2127569937015427409 |

Models ship from `node_modules/img-auto-parallax/models/` (largest ONNX ~19 MiB, under Cloudflare Pages’ 25 MiB per-file limit). Vite also bundles `onnxruntime-web` WASM; the asyncify artifact is ~29 MiB and blocks Pages deploy, so this demo is listed under **Not yet deployed** in `scripts/make-index.mjs` while remaining fully static for local/preview hosts. Dev copies smaller WASM slices into `public/onnx-wasm/` for ORT path configuration.