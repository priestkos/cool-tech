# OpenVector Trace Lab

Offline lab around the **real** [OpenVector](https://github.com/Microck/openvector) **v0.1.6** browser WASM editor (commit `6c8bd169ea8f0fc247518f56fc9bc0c02261abe2`). Independent demo — not official. npm `0.1.7` / current `main` were intentionally unused.

## Commands

```sh
cd apps/openvector-trace-lab
bun install
bun run dev          # http://localhost:5173 — /app/ has COOP/COEP
bun test
bun run typecheck
bun run build
bun run preview
node scripts/write-baselines.mjs   # refresh stored VTracer baseline SVG
```

## Architecture

- **React lab shell** (fixtures, compare slider, path view, baselines, About).
- **Official editor, local:** `bun run dev` and `bun run preview` serve `public/app/` at `/app/` and set COOP/COEP on that response and on the lab shell (`vite.config.ts`). The shell iframe is `src="/app/"`. Fixtures are fetched from `/fixtures/...` (`src/lib/fixtures.ts`).
- **Pages:** `scripts/build-site.sh` publishes this app at `/apps/openvector-trace-lab/` with `--base`. The iframe and fixture URLs stay root-absolute, so they request `/app/` and `/fixtures/` on the site host. `public/_headers` is copied into this app's `dist/` and its rules use those same root paths (`/app/*`). Pages applies the `_headers` file at the deploy root (`site-dist/_headers`), not `site-dist/apps/openvector-trace-lab/_headers`, so those COOP/COEP rules do not attach on the monorepo site. The in-app `crossOriginIsolated` badge reads the iframe.
- **`openVectorHost.pickImages` / `download`** and drop → `importImages` → `open_images` are unchanged from upstream `browser-host.js` / `launch.js`.
- **`openvector@0.1.6` npm** is devDependency for Bun tests only (Node-API `CoreSession`), never imported by the browser bundle.
- **Baselines**: stored `@visioncortex/vtracer` SVG in `public/baselines/`; live ImageTracerJS runs in-browser (labelled, not OpenVector).

## Building the official editor

From [OpenVector source](https://github.com/Microck/openvector/releases/download/v0.1.6/openvector-0.1.6-source.tar.gz) (sha256 `0f56f975a89e2b10cf51c2d63d18e0beca894a42bdc3c1c85a608d8e8bbd43ae`):

```sh
cd openvector-0.1.6-source/web
rustup toolchain install nightly-2026-11-26 --profile minimal --target wasm32-wasip1-threads --component rust-docs
cargo install wasm-bindgen-cli --version 0.2.129 --locked   # with nightly ≥1.86
npm ci                                                      # lock: @bjorn3/browser_wasi_shim@0.4.2, esbuild@0.27.0 (build-only)
WASI_SDK_PATH=/path/to/wasi-sdk-25.0-x86_64-linux npm run build   # RUSTUP_TOOLCHAIN=nightly-2026-11-26, Cargo.lock --locked
```

Then sync into this app:

```sh
OPENVECTOR_DIST_APP=/path/to/web/dist/app node scripts/sync-editor-dist.mjs
```

Committed engine wasm (this tree):  
`public/app/engine/edc4582b23b422d3c97ca1d371b9a778e1eca22e0457a972e5a580e622a14335.wasm` (sha256 of file = hex name).

## Fixtures (sha256)

| File | SHA-256 |
|------|---------|
| `browser-session-logo.png` | `8f0de46b…c32cf91` |
| `browser-session-logo.jpeg` | `723427a8…170e5a` |
| `recent30-artwork.png` | `a2704049…b2b2dbf` |
| `openvector-logo.png` | `575e8bb1…b240025` |
| `sample.png` | `ef6f29c3…ffc22b` |

Vendor host hashes: `vendor/openvector-web-sources/` (see `src/features/lab/lab.test.ts`).

## 3-day rule

`bunfig.toml`: `minimumReleaseAge = 259200`. Exact pins in `package.json`; `bun.lock` committed. Youngest eligible pin at assignment: `openvector@0.1.6` (2026-11-26T19:08:47Z).

## Credits

- https://github.com/Microck/openvector
- https://openvector.app/
- https://x.com/JustMicrock/status/2126025102676349383
- https://www.npmjs.com/package/openvector/v/0.1.6
- https://github.com/Microck/openvector/releases/tag/v0.1.6