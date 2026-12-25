# WateryJS Lab plan

## Goal

Ship the upstream WateryJS water studies lab (21 scenes, dock UI, WebGPU/WebGL 2) under `apps/wateryjs-lab/` with pinned vendored source, Bun build, and cool-tech site base path.

## MVP scope

- Vendored runtime tree from commit `3218d93` only (pruned import graph).
- Vite build with `index.html` + `examples/lab.html`.
- Exact deps: `three@0.187.0`, `vite@8.4.5`, `playwright@1.66.1` (capture).
- Desktop/mobile screenshots and walkthrough video on software WebGL 2.
- Tracking record and PR with media; no merge.

## Out of scope

- Copying upstream `gh-pages` or newer than 72h commits.
- Custom water shaders or scene replacements.
- Cloudflare deploy changes / `PENDING` entry.

## Tasks (done)

1. Vendor reachable `src/`, `demo/`, `examples/`, `tools/swell|connected*`, licenses.
2. Patch `demo/frost.js` dynamic pose dispatch (`Object.hasOwn`).
3. Lab credit block + meta title; `bunfig.toml`, lockfile age audit, `UPSTREAM.md`.
4. Build with `--base=/apps/wateryjs-lab/`; Playwright captures + 23-scene network audit.

## Stack

- Bun + Vite 8.4.5 — matches monorepo site build; avoids upstream vulnerable Vite 8.2.2.
- three.js from npm — upstream peer range, bundled by Vite.

## Deferred

- Software WebGPU captures (blank on this VM; WebGL 2 used per pre-launch findings).