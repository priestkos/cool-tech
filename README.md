# cool-tech

A daily tech-demo playground. Each pick is one small, self-contained app in `apps/<slug>/`.

Live at **https://priestkos-cool-tech.pages.dev/** — one path per app, no paid backend or model enabled.

## Layout

- `AGENTS.md` — rules for agents working in this repo
- `skills/project-planning/` — opinionated Bun/shadcn planning skill
- `apps/` — one demo per kebab-slug
- `scripts/build-site.sh` — build deployable apps into one static tree for Cloudflare Pages
- `scripts/make-index.mjs` — writes the site index and the "not yet deployed" list
- `tracking/<slug>.json` — current pin and build mode for that demo
- `tracking/seen-bookmarks.json` — rollup of proposed, built, and skipped picks

## Run a demo

Each app is its own Bun project:

```bash
cd apps/<slug>
bun install
bun run dev
```

`bun install` reads that app’s `bunfig.toml`, which sets `[install] minimumReleaseAge = 259200`. A release younger than 72 hours will not install. Commands, pins, and limits for one lab live in `apps/<slug>/README.md`.

Each app also typechecks, builds and tests on its own:

```bash
cd apps/<slug>
bun run typecheck   # where the app defines it
bun run build
bun test
```

Some labs need more than the dev server:

| App | Constraint |
|---|---|
| `apps/eve-agent-lab/` | Node.js 24+ for the eve dev process. Bun still installs packages and runs scripts. Default mode uses `mockModel` and no API key. |
| `apps/reverb-voice-lab/` | WebGPU browser (recent Chrome, Edge, or Safari 26+). Weights are CC BY-NC 4.0. |
| `apps/screen-relay-console/` | Node ≥22 for `screen-relay@0.1.0`. Mock PNG frames are the default. Live mode attaches to a local engine at `http://127.0.0.1:8080` after `npx screen-relay@0.1.0 install` and `screen-relay up -d`. |
| `apps/polyfork-kit-lab/` | Offline catalog snapshot by default. Live mode is the only path that loads `.mjs` modules from `polyfork.dev`, and those modules are not committed. |
| `apps/psychoscript-lab/` | `bun run dev` starts Vite and a Bun API on `127.0.0.1:4177` (`PSYCHOSCRIPT_LAB_API_PORT`). Runs, snapshots, and escape probes post to `/api/*`. The static bundle has no interpreter. |
| `apps/unkernel-shell-lab/` | `bun install` downloads and hash-checks `public/distros/alpine.erofs`. Dev and preview set COOP/COEP. The Pages tree does not. Optional Debian image: `FETCH_DEBIAN=1 bun run scripts/fetch-assets.ts`. |
| `apps/openvector-trace-lab/` | Dev and preview set COOP/COEP and serve the WASM editor at `/app/`. The iframe and fixtures use `import.meta.env.BASE_URL` paths (`app/`, `fixtures/...`), so they work under `/apps/openvector-trace-lab/`. Rebuilding the editor is a separate Rust/WASI toolchain; see the app README. |
| `apps/pascal-building-lab/` | The 3D viewer needs a WebGPU browser. `bun run dev` is otherwise a normal Vite app. |
| `apps/openbone-player-lab/` | Run `bun run fetch-assets` when `public/examples` is missing. Default renderer is WebGL; `renderer="canvas"` is the fallback. |
| `apps/mirage-terminal-lab/` | `bun run preview` after `build` is the reliable UI. Raw `vite` dev can fail while prebundling unused optional peers. |
| `apps/excaliflow-flow-lab/` | iframe `src` is `import.meta.env.BASE_URL` + `excaliflow/index.html` (`useExcaliflowFrame.ts`), so it works under `/apps/excaliflow-flow-lab/`. The engine at `public/excaliflow/` uses relative paths. |
| `apps/directed-ocean-lab/` | iframe `src` is `import.meta.env.BASE_URL` + `vendor/directed-ocean/index.html` (`vendor-url.ts`), so it works under `/apps/directed-ocean-lab/`. Dev and preview serve the vendor tree at `/vendor/directed-ocean` with the Vite plugin, and `vite build` copies it to `dist/vendor/directed-ocean`. `?backend=webgl2` is an explicit view; `navigator.gpu` only feeds the host badge. |
| `apps/directed-lighting-lab/` | `createRenderer({ allowWebGL: false })`. The canvas needs a WebGPU browser. Without it the lab status is `fallback` and the scene does not start. `bun test` does not need a GPU. |
| `apps/motion-previs-stage-lab/` | `build` is `tsc -p vendor/upstream/tsconfig.json && vite build`. Root `tsconfig.json` references that upstream project. Vite `root` is `vendor/upstream` and the config sets `base: './'`. The site build runs `bun run build -- --base=/apps/motion-previs-stage-lab/` because `vite build` is the last step. |
| `apps/hallmark-slop-lint-lab/` | `bun run build` runs `lint:generate` first (Chrome via `CHROME_PATH` or `/usr/local/bin/google-chrome`). The site build runs that same script, so a missing Chrome fails this app and leaves `site-dist` unchanged. Vendored scripts have local CodeQL patches; see `UPSTREAM.md`. This app is not in `.github/dependabot.yml`. |
| `apps/recreate-aaa-replay-lab/` | `bun run build` runs `fixtures:media` first, which calls `ffmpeg` and writes `public/fixtures/lab-fixture.json`, `reference.webm`, and `candidate.webm`. The site build runs that same script. Without `ffmpeg` this app fails and `site-dist` stays as it was. |
| `apps/img-auto-parallax-lab/` | Static for `bun run dev` and `bun run preview`. The production bundle emits `onnxruntime-web` asyncify WASM (~29 MiB), above Cloudflare Pages' 25 MiB per-file cap, so it stays on the PENDING list. Models load from `node_modules`. |
| `apps/tui-terminal-lab/` | Needs Node.js ≥ 24 for the terminal apps. The Vite build is a short HTML notice. PENDING. |
| `apps/open-scenes-lab/` | `bun run dev` spawns `node vendor/open-scenes/server/director.mjs` on `127.0.0.1:8731` (`OPEN_SCENES_DIRECTOR_PORT` / `PORT`) and proxies `/viewer`, `/api`, and `/scenes`. PENDING: a static page has no director. |
| `apps/archify-map-lab/` | `bun run dev` starts Vite and a Bun API on `127.0.0.1:3955` (`ARCHIFY_MAP_LAB_API_PORT`). Validate/render and architecture delta need that process. PENDING. |
| `apps/unslop-detector-lab/` | `bun run dev` starts Vite and a Bun API on `127.0.0.1:5188` (`UNSLOP_LAB_API_PORT`). `scanSource` loads through `createRequire` and does not run in the static bundle. PENDING. |
| `apps/immersive-map-lab/` | The globe needs a WebGPU browser (Chrome, Edge, or Safari 18+). Default tiles are the package's hosted PMTiles (no API key). An offline archive is `ImmersiveMapSettings.tileArchive` pointed at a range-request PMTiles URL. |
| `apps/ultra-text-lab/` | `ultra-text@1.3.0` renders on WebGPU. Headless captures use `--enable-unsafe-webgpu` (Lavapipe-class). `--use-angle=swiftshader` has produced all-black frames; see `apps/ultra-text-lab/docs/SOFTWARE_GPU.md`. |
| `apps/nedo-sim-lab/` | Vendored Atelier and Gelée scenes use WebGPU. Missing `shader-f16` drops the lab to FP32. Weights stay under `vendor/NeDO-Web-Sim/assets/weights/`. |
| `apps/svedit-canvas-lab/` | Static `@svedit/react@0.16.0` editor. The sample figure `src` is `import.meta.env.BASE_URL` + `lab-figure.svg` (`public/lab-figure.svg`), so it works under `/apps/svedit-canvas-lab/`. |
| `apps/puppet-theater-lab/` | Vendored puppet-theater stage uses `THREE.WebGLRenderer`. Scene Play calls `sound.unlock()`. `bun test` does not need a GPU. |
| `apps/daedala-sim-lab/` | `prebuild` runs `node scripts/bake-all.mjs` (Node + `webgpu`). If `VK_ICD_FILENAMES` is unset and Lavapipe's ICD exists, bake points Vulkan at it. Viewers prefer WebGPU and fall back with `forceWebGL`. Pack data under `public/packs/*/data/` is committed; `bun run dev` does not rebake. |
| `apps/glsl-studies-lab/` | Vite `base` is `/apps/glsl-studies-lab/`. Open `http://127.0.0.1:5173/apps/glsl-studies-lab/`. `StudyRenderer` needs WebGL2. `prebuild` runs `python3 scripts/generate-vendor-catalog.py`; a missing upstream checkout clones `gokayfem/glsl-studies` at the pin. |
| `apps/weedsjs-meadow-lab/` | Needs WebGPU or WebGL 2. The meadow runner uses `THREE.WebGPURenderer` and can force the WebGL backend. |
| `apps/allweatherjs-storm-lab/` | Needs WebGPU or WebGL 2. Spatial audio starts only after a user gesture. |
| `apps/diffusers-browser-lab/` | WebGPU browser. Checkpoints download from Hugging Face at runtime (footprints in `src/lib/checkpoints.ts`). Ideogram ids are gated; the token field stays in the page session. Gallery images live in IndexedDB. |
| `apps/openpiano-lab/` | Vite `base` is `/`. Site builds pass `--base=/apps/openpiano-lab/`. `build:subpath` is the local equivalent. Playback needs a user gesture (`piano.unlock()`). MIDI input is file upload; there is no `requestMIDIAccess`. |
| `apps/evangelion-ui-control-room/` | Topo map uses `THREE.WebGLRenderer`. `postinstall` rewrites three's `generateUUID` to `crypto.getRandomValues`. |
| `apps/tla-ts-lab/` | `bun run dev` starts Vite and a Bun API on `127.0.0.1:3951` (`TLA_TS_LAB_API_PORT`). Verify spawns Node 26 (`TLA_TS_NODE_BIN`, or nvm `v26.15.1` / `v26.14.0`, or `/usr/local/bin/node26`). PENDING. |
| `apps/anagram-detector-lab/` | `bun run dev` starts Vite and Python `-m server` on `127.0.0.1:5199` (`ANAGRAM_LAB_API_PORT`). First analyze downloads ~1.58 GB Hugging Face weights plus fastText `lid.176.bin`. PENDING. |
| `apps/sprite-stack-studio/` | `predev`, `prebuild`, and `pretest` run `scripts/ensure-venv.ts`, which creates `.venv` with `python3` when `.venv/bin/python` is missing. PENDING. |

## Deploy

One Cloudflare Pages project, one path per published app. Apps are built with `--base=/apps/<slug>/` so their assets resolve under the deployed path.

```bash
scripts/build-site.sh                 # -> site-dist/ (apps/<slug>/ + index.html)
npx wrangler pages deploy site-dist --project-name cool-tech
```

`scripts/build-site.sh` skips slugs from `node scripts/make-index.mjs --pending-slugs`. Every other app is installed, built, and copied from `dist/` into `site-dist/apps/<slug>/`. A per-app log lands in `../site-build-logs/`. If any install fails, the build exits non-zero, or `dist/index.html` is missing, the script exits 1 and leaves the previous `site-dist` in place. `scripts/publish-site.py` swaps the staged tree into `site-dist` only after every included app succeeds. `scripts/make-index.mjs` writes the index from each app's own `<title>`.

`--base=/apps/<slug>/` follows `scripts.build`:

- Exactly `tsc -b && vite build`: `bun run build -- --base=/apps/<slug>/`.
- The script contains `vite build` and a later `&&`: each `vite build` is rewritten to `vite build --base="/apps/<slug>/"` and the whole string runs under `bash -lc`. Login shells on Debian may replace `PATH`, so the script prepends the app `node_modules/.bin` and the repo-root `node_modules/.bin` inside that shell (`app_build_path` / `run_bash_lc_build`). `apps/pele-diagram-race/` is this case, so `node scripts/measure-bundles.mjs` still runs after Vite.
- The script contains `vite build` as its last step: `bun run build -- --base=/apps/<slug>/`. Leading commands run, and the extra flag is appended for Vite. That covers Hallmark (`lint:generate`, needs Chrome), Recreate-AAA (`fixtures:media`, needs `ffmpeg`), Gaussian Splat Lite (`prepare:assets`, local PLY/RAD via `gsl-build-rad`), diagram-design (copies vendored assets, then writes the manifest and verify cache), and Motion Previs (`tsc -p vendor/upstream/tsconfig.json && vite build`).
- The script has no `vite build`: `bun run build` unchanged. `apps/openui-agent-ui/` uses `next build` and is also PENDING, so the loop skips it before this branch.

Public assets and iframes must not use root-absolute paths (`/fixtures/...`, `/app/`). Under `/apps/<slug>/` those URLs miss, and Pages responds with the site index. In bundled code use `` `${import.meta.env.BASE_URL}fixtures/...` `` (`BASE_URL` already ends with `/`). In a file copied from `public/`, resolve with `new URL("../file.json", import.meta.url)`. For `<link rel="icon" href="/favicon.svg">` in `index.html`, keep the file at `public/favicon.svg`; Vite rewrites the href to `--base`. Do not point the icon at `/vite.svg`.

`scripts/make-index.mjs` keeps a `PENDING` list of apps whose pages cannot work on this static host. The site build does not install or copy them. The index explains why under "Not yet deployed". Move an entry out of `PENDING` once its static build can stand alone.

Pages reads custom headers from `site-dist/_headers` only. Vite `server.headers` and `preview.headers` apply to `bun run dev` and `bun run preview`, not to the Pages tree. `apps/openvector-trace-lab/public/_headers` is copied to `site-dist/apps/openvector-trace-lab/_headers`, and its rules are written for `/app/*` at the site root, so they do not attach to `/apps/openvector-trace-lab/app/*`.

## Dependencies

`.github/dependabot.yml` registers each app as its own `bun` directory, weekly, with `cooldown.default-days: 3` (the same 72 hours as `minimumReleaseAge`). `open-pull-requests-limit: 0` disables version-update pull requests. Security update pull requests are a separate limit and still open. `apps/hallmark-slop-lint-lab/` has no directory entry.

## Provenance

`tracking/<slug>.json` is the current pin and build mode. `tracking/seen-bookmarks.json` should match that file and the app README after a remake. The table below is the exception list: every other demo uses real upstream code at a pin at least three days old.

## Clean-room and inspired builds

The demos below do not include the project's original code. A demo that does ship upstream source stays out of this table and records its pin in `tracking/<slug>.json` instead.

| App | Build type | Upstream | Status |
|---|---|---|---|
| `apps/agent-desktop-tree-lab/` | inspired-fixture-only | https://github.com/vercel-labs/agent-desktop | kept: Native Rust/OS computer-use CLI; there is no browser package to drop into Vite. |
| `apps/anatomy-machine-lab/` | inspired-fixture-only | https://github.com/wheresryan22/anatomy | kept: It is an agent skill, not a browser library; the official generator cannot run inside a no-key Vite app. |
| `apps/benchup-board-lab/` | clean-room-recreation | https://github.com/BenchUp3D/benchup | kept: The official app is a Rust/WASM/WebGPU workspace, not an npm component; a remake can host or embed the official v0.7.2 browser dist rather than wrap it as a shadcn widget. |
| `apps/design-agent-brief-studio/` | inspired-fixture-only | https://github.com/langchain-ai/design-agent | kept: The actual product is a hosted/agent pipeline with model credentials, not a Bun+Vite library. |
| `apps/gradient-playground/` | clean-room | https://gradients.sh | kept: the demo ships its own shader engine under `src/lib/gradient-engine/` and only reproduces the public `npx shadcn add` command; no gradients.sh component source is copied. |
| `apps/kitesurf-cdp-lab/` | clean-room | https://github.com/cloudflare/kitesurf | kept: Kitesurf is a Workers/WASM browser engine built with Bazel and wrangler, not a library you import in a Vite app. A faithful remake cannot live inside apps/kitesurf-cdp-lab alone. |
| `apps/opencrawl-board-lab/` | clean-room | https://github.com/getopencrawl/opencrawl-core | kept: The official product is a Docker/MCP server and console, not a package you pin into a Bun+Vite+shadcn app. |
| `apps/polyfork-kit-lab/` | hybrid | https://polyfork.dev | hybrid: bundles the public catalog snapshot (`polyfork-catalog`, CC BY 4.0 data) and leaves `.mjs` modules on the official CDN; the offline parametric preview is a local stand-in, not Polyfork source. |
| `apps/reanimate-motion-diff-lab/` | inspired-recreation | https://github.com/NiazMorshed2007/reanimate | kept: It is a Claude Code skill with Playwright recording, not a library that runs inside a Vite page. |
| `apps/screenshot-to-tokens-lab/` | inspired-fixture-only | https://github.com/nhunsaker/screenshot-to-tokens | kept: Faithful use of the official pipeline needs model/segmentation APIs and is not a no-key Bun+Vite integration. |
| `apps/security-audit-explorer/` | hybrid | https://github.com/cloudflare/security-audit-skill | hybrid: the report schema and dependency-free validators are vendored at commit `c1c8a8c`; the explorer UI, triage state and example runs are local. |
| `apps/selfgraph-lab/` | hybrid | https://github.com/hydra-db/selfgraph | hybrid: tests use the real package, browser store is clean-room |
| `apps/stack-diagram-studio/` | recreation | https://github.com/caru-ini/stack-diagram | kept: The actual product is an agent skill plus Python logo fetch, not a Vite-installable library; running it faithfully needs an agent and network. |
| `apps/vybbench-lab/` | inspired-fixture-only | https://github.com/cocolabsai/vybbench | kept: The official scorer is Python plus a HuggingFace dataset, not something to import in Vite. The current lab already uses published scores; swapping mock SVGs for official dataset stills would be a data fix, not a code remake. |

## Not yet deployed

Twenty apps are left off the live index. `scripts/make-index.mjs` lists each one and its reason. The [live index](https://priestkos-cool-tech.pages.dev/#not-yet-deployed) shows that list after the next Pages deploy. Three need a Workers function (`openui-agent-ui`, `copilotkit-genui-catalog`, `web-fetch-lab`). Sixteen need a local process or runtime (`bun-fmt-playground`, `hyperframes-studio-lite`, `open-code-review-playground`, `sandbox-runtime-playground`, `hyper-elements-studio`, `screen-relay-console`, `sprite-stack-studio`, `eve-agent-lab`, `megamemory-graph-lab`, `psychoscript-lab`, `tui-terminal-lab`, `open-scenes-lab`, `archify-map-lab`, `unslop-detector-lab`, `tla-ts-lab`, `anagram-detector-lab`). `img-auto-parallax-lab` is static locally, and its asyncify WASM file is over the Pages per-file cap. No paid backend is enabled for any of them.
