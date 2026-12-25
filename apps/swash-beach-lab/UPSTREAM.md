# Swash upstream vendoring

| Field | Value |
| --- | --- |
| Repository | https://github.com/Zicore/swash |
| Commit | `339d120f44c268ef43c3d9b30b94b7cc63fcadc8` |
| Commit date (UTC) | `2026-12-18T17:59:19Z` (Dec 18, 2026, 11:29:19 PM IST) |
| License | MIT — Copyright (c) 2026 Zicore |
| npm package | none |

Age check at lab build (Dec 21, 2026 UTC): `main` on GitHub remained at this commit; no newer commit was at least 72 hours old.

## Vendored paths (app root)

- `LICENSE`, `CREDITS.md` (CC0 Poly Haven scans and MIT TreeGen Studio plants noted in CREDITS)
- `index.html` (lab title + chrome script only)
- `src/**` — production import graph from `src/main.ts` (simulation, WGSL, manifests)
- `src/lab/chrome.ts` — cool-tech lab banner (DOM-safe)
- `public/favicon.ico`, `public/favicon.svg`, `public/apple-touch-icon.png`
- `public/assets/**` — runtime rocks/flora/textures (116 files, ~64.7 MB)

## Pruned (not vendored)

- `lab/**` (dev-only module harnesses)
- `tools/**` (screenshot/publish/soak and offline Blender asset pipeline; no `@gltf-transform/*` deps installed)
- `docs/**`, root `README.md`, `.gitattributes`, `.gitignore`, `package-lock.json`

## Git LFS

Binaries were materialized with `git lfs pull` at commit `339d120` before commit. Spot check: `public/assets/rocks/stone_block.glb` — 284436 bytes, sha256 `79a781e74a7c3e22ddd0a8df0f9018fbca0403bd17ecc06152e209a59b256b719`. No pointer-sized (~131 B) assets remain under `public/assets/`.

## Patches

| Package | Change |
| --- | --- |
| `three@0.187.0` (npm) | Installed from npm, not vendored. `MathUtils.generateUUID` in 0.187.0 uses `crypto.getRandomValues()`; no UUID patch applied. |

## Lab-only additions

- `src/lab/chrome.ts`, `scripts/*`, `docs/*`, `PLAN.md`, `README.md`, `bun.lock`, `lockfile-age-audit.json`, `bunfig.toml`, `package.json`, `vite.config.ts`

## Security notes (CodeQL)

Upstream `fromMarkup` / `glass.ts` use trusted SVG `innerHTML`; lab chrome does not add new `innerHTML` from user input. Query `?lang=en` default in docs/captures; visitor text stays out of markup sinks.

## Verification and deployment status

The WebGPU visual verification (screenshots and video) is missing because of a limitation on our end, not a problem in the demo: headless Chromium Dawn on our Linux build/capture environment falls back to SwiftShader (maxSampledTexturesPerShaderStage = 16), while Swash's fragment shaders sample 17-20 textures, so the scene never reaches window.__ready here. See docs/SOFTWARE_GPU.md for the Lavapipe probe. Per Sai's instruction on Dec 22, 2026 at 12:40 AM IST ("Mark it as a limitation on our end and merge it anyway, adding it on the list of apps that do not get deployed on our routine to cloudflare"), this app was listed in PENDING in scripts/make-index.mjs and kept off the Cloudflare Pages deploy. On Dec 25, 2026, Sai asked that demos which could not be verified on software GPU be deployed with the rest, so this app moved to the UNVERIFIED list in scripts/make-index.mjs: it is built and deployed with the other live apps, and the index marks it "Unverified".
