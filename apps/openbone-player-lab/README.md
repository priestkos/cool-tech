# OpenBone Player Lab

Offline lab on the real [**@openbone/player@0.4.13**](https://www.npmjs.com/package/@openbone/player) package (MIT, [UXCentury/open-bone](https://github.com/UXCentury/open-bone)). Uses ESM imports through Vite — **`@openbone/player/bundle` and esbuild are not used**. This cool-tech demo is independent and not official.

## Commands

```bash
cd apps/openbone-player-lab
bun install
bun run fetch-assets   # only if public/examples is missing (verified SHA-256)
bun run dev            # Vite dev server (default http://localhost:5173)
bun test
bun run typecheck
bun run build
bun run preview
bun run verify-ages    # recheck bun.lock packages vs now − 72h
```

## Goal

Explore official sample rigs (knight, walker, button) with the real web component and `Player` APIs: state machines, animations, skins (`default` only in shipped examples), playback speed, mute/bus controls, and WebGL vs Canvas renderers.

## Architecture

- **Vite 8 + React 19 + shadcn/ui** host; `definePlayerElement()` registers `<openbone-player>`.
- **Assets** — `public/examples/*.obone` plus `assets/eleven/` and `assets/canva/` from git tag **v0.4.13** (`37ce9379b5b5a0720a2ef1c5b78e696ebaa1a2a2`), SHA-256 verified at fetch time.
- **QuickJS wasm** — loaded from `quickjs-emscripten` via Vite; `optimizeDeps.exclude: ["quickjs-emscripten"]` in `vite.config.ts` (per OpenBone README). No wasm copied into `public/`.
- **Offline** — no runtime CDN fetches; only local rigs, images, audio, and package wasm.
- **Renderer** — `renderer="webgl"` (default); `renderer="canvas"` for Canvas 2D; falls back honestly when WebGL2 is unavailable.

## Packages (exact pins)

| Package | Version | Published (UTC) |
|---------|---------|-----------------|
| @openbone/player | 0.4.13 | 2026-11-26T16:21:42.965Z |
| @openbone/core | 0.4.13 | 2026-11-26T16:20:03.650Z |
| @openbone/runtime | 0.4.13 | 2026-11-26T16:20:19.995Z |
| react / react-dom | 19.3.1 | 2026-10-14 |
| vite | 8.3.5 | (bundles rolldown; no esbuild installed) |
| quickjs-emscripten | 0.32.0 | 2026-02-16 (transitive) |
| zod | 4.6.7 | 2026-10-12 (transitive) |
| earcut | 3.2.4 | 2026-09-28 (transitive) |

Install uses `bunfig.toml` `minimumReleaseAge = 259200`. Build-time cutoff (this tree): **2026-11-26T16:48:39Z** — `bun run verify-ages` must pass before shipping.

## Production bundle (indicative)

From `bun run build` (Nov 29, 2026):

- **JS (main chunk):** ~803 kB minified / ~254 kB gzip (`index-*.js`)
- **QuickJS wasm (rolled in):** ~503 kB + ~1.0 MB + ~1.2 MB + ~1.5 MB variants (Vite emits multiple emscripten wasm assets)
- **Sample assets (committed, not in JS bundle):** ~1.74 MB under `public/examples/`

## Credits

- https://github.com/UXCentury/open-bone  
- https://openbone.io/  
- https://www.npmjs.com/package/@openbone/player  
- Release: https://github.com/UXCentury/open-bone/releases/tag/v0.4.13  

See `THIRD_PARTY_LICENSES.md` and the in-app **About** panel.