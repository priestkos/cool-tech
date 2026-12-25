# FireyJS Fire Lab — plan

## Goal

Ship the upstream FireyJS 0.2.0 interactive Fire Lab (32 scenes) under `apps/fireyjs-fire-lab/` in cool-tech, vendored from commit `93a4c301167d8f60d8373032b76059d18e4183ad`, built with Bun and Vite for static hosting at `/apps/fireyjs-fire-lab/`.

## MVP scope

- Vendored `demo/` + `src/` import graph from the pin; pruned promo, docs, tests, tools, examples, barrel files.
- Exact dependency pins: `three@0.187.0`, `vite@8.4.5`, `playwright@1.66.1`; `bunfig.toml` + `bun.lock`; `lockfile-age-audit.json` with clean `bun audit`.
- Default scene `campfire`, English UI, deep links `?scene=`.
- Small cool-tech credit block; README + UPSTREAM.md + tracking JSON.

## Out of scope

- Merging the PR; newer upstream commits; shipping `promo/` or full repo tree; custom fire shaders or UI rewrites.

## Tasks

1. Vendor and prune upstream files; add app `package.json`, Vite config, `index.html`.
2. `bun install`, build with subpath base, fix any asset gaps.
3. Playwright capture (WebGL SwiftShader): desktop/mobile screenshots + walkthrough video; asset reachability for all 32 scenes.
4. Document kept/pruned lists, audits, artifacts; open PR with screenshot and video.

## Stack

- **Bun** — installs pinned tree; 72h `minimumReleaseAge`.
- **Vite 8.4.5** — bundles real upstream lab; no vulnerable upstream Vite 8.2.2.
- **three 0.187.0** — peer-compatible with FireyJS 0.2.0; from npm, not vendored.
- **Playwright** — verification captures only.

## Deferred

- Cloudflare deploy wiring; WebGPU software captures if SwiftShader WebGPU unavailable on CI box.