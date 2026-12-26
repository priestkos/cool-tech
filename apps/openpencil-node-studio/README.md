# OpenPencil Node Studio

Browser studio demo for [`@open-pencil/core`](https://www.npmjs.com/package/@open-pencil/core) **0.19.0-beta.2**: real CanvasKit (Skia WASM) rendering, Taffy auto-layout, scene graph editing, HTML/CSS import, `.fig` I/O, variables with live **DESIGN.md** export, and an offline layout planner.

## Run

```bash
cd apps/openpencil-node-studio
bun install
bun run dev
```

## Scripts

- `bun run build` — production bundle (`base: ./` for Cloudflare Pages)
- `bun run preview` — preview the build
- `bun test src/lib` — unit/smoke logic tests
- `bun run audit:lockfile` — verify 72h lockfile age policy
- `bun audit` — dependency advisories
- `bun run capture` — headless SwiftShader verification captures (after build)

## Upstream

See [UPSTREAM.md](./UPSTREAM.md) for pin, license, and source links.