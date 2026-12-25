# Swash Beach Lab

Interactive lab packaging [Zicore/swash](https://github.com/Zicore/swash) (MIT) — real-time ocean, surf, and sand on WebGPU.

- **Upstream commit:** `339d120f44c268ef43c3d9b30b94b7cc63fcadc8`
- **Live upstream demo:** https://zicore.github.io/swash/ (requires WebGPU)

## Run locally

```bash
cd apps/swash-beach-lab
bun install
bun run dev
```

Open the URL Vite prints (default port `5180`). Query flags match upstream (`?scene=beach|lagoon`, `?quality=low|medium|high|ultra`, `?lang=en|de`, `?lock=play` for automated pointer lock).

## Build

```bash
bun run build
bun run build -- --base=/apps/swash-beach-lab/
bun run preview
```

## Compliance

- `bunfig.toml` enforces `minimumReleaseAge = 259200` (72h).
- `bun run audit:lockfile` refreshes `lockfile-age-audit.json`.

See `UPSTREAM.md` for vendored paths, LFS verification, and pruned upstream tree.

## Deployment status

The WebGPU visual verification (screenshots and video) is missing because of a limitation on our end, not a problem in the demo: headless Chromium Dawn on our Linux build/capture environment falls back to SwiftShader (maxSampledTexturesPerShaderStage = 16), while Swash's fragment shaders sample 17-20 textures, so the scene never reaches window.__ready here. See docs/SOFTWARE_GPU.md for the Lavapipe probe. Per Sai's instruction on Dec 22, 2026 at 12:40 AM IST ("Mark it as a limitation on our end and merge it anyway, adding it on the list of apps that do not get deployed on our routine to cloudflare"), this app was listed in PENDING in scripts/make-index.mjs and kept off the Cloudflare Pages deploy. On Dec 25, 2026, Sai asked that demos which could not be verified on software GPU be deployed with the rest, so this app moved to the UNVERIFIED list in scripts/make-index.mjs: it is built and deployed with the other live apps, and the index marks it "Unverified".
