# Daedala Sim Lab

React lab over **real** [Daedala](https://github.com/metavert-io/daedala) `v0.1.5` (`e667cee`) example scenes vendored under `packs/`.

## Run

```bash
cd apps/daedala-sim-lab
bun install
bun run bake    # Node WebGPU bake → public/packs/*/data/
bun run dev
```

## Scenes

| Lab scene | Upstream pack | Playback |
|-----------|---------------|----------|
| Hello hills / city / VAT | `packs/hello` | Mixed live GPU + baked glTF/VAT |
| Growth | `packs/growth` | Baked simulation, live shader time |
| Destruction | `packs/destruction` | Baked rigid collapse, scrubbable time |
| Eroded world | `packs/erosion` | Baked terrain + live GPU rain |

## Build / test

```bash
bun run typecheck
bun test src/lib
bun run build -- --base=/apps/daedala-sim-lab/
bun run smoke
bun run capture:docs
```

Static site: production build with `--base=/apps/daedala-sim-lab/` (no server required).