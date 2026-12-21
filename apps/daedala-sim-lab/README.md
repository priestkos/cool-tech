# Daedala Sim Lab

React lab over [Daedala](https://github.com/metavert-io/daedala) `v0.1.0` (`bee7066`). Example scenes are vendored under `packs/`. Pin, prune list, and bake-time `webgpu@0.6.2` are in [UPSTREAM.md](./UPSTREAM.md).

## Run

```bash
cd apps/daedala-sim-lab
bun install
bun run bake    # Node WebGPU bake → public/packs/*/data/
bun run dev
```

Pack data under `public/packs/{hello,growth,destruction,erosion}/data/` is committed, so `bun run dev` can start without rebaking. `bun run bake` refreshes that tree.

## Scenes

| Lab scene | Upstream pack | Playback |
|-----------|---------------|----------|
| Hello hills / city / VAT | `packs/hello` | Mixed live GPU + baked glTF/VAT |
| Growth | `packs/growth` | Baked simulation, live shader time |
| Destruction | `packs/destruction` | Baked rigid collapse, scrubbable time |
| Eroded world | `packs/erosion` | Baked terrain + live GPU rain |

The catalog iframe loads `` `${baseUrl}packs/${pack}/web/index.html` `` (`viewerPath` in `src/lib/scene-catalog.ts`).

## Build / test

```bash
bun run typecheck
bun test src/lib
bun run build -- --base=/apps/daedala-sim-lab/
bun run smoke
bun run capture:docs
```

`prebuild` is `node scripts/bake-all.mjs`, the same command as `bun run bake`. Bake runs each pack's `bake.mjs` with Node. If `VK_ICD_FILENAMES` is unset and `/usr/share/vulkan/icd.d/lvp_icd.json` exists, bake sets that Lavapipe ICD. A failed bake fails `bun run build` and, on the site build, leaves `site-dist` unchanged.

## GPU

`createApp` in `src/daedala-shell/shell.js` prefers `navigator.gpu` and otherwise constructs `THREE.WebGPURenderer` with `forceWebGL: true`. With neither backend the viewer fails.

Static site: production build with `--base=/apps/daedala-sim-lab/`. No app server.
