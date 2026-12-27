# Export² Pipeline Lab

Static browser workbench for the [export2](https://github.com/wrong-nebula/export2) WebAssembly engine (pinned in [UPSTREAM.md](./UPSTREAM.md)).

## Run

```bash
cd apps/export2-pipeline-lab
bun install
bun run dev
```

## Features

- Bundled SVG, PNG, GLB, and ASE palette samples
- Drag-and-drop inspect (layers, colors, dimensions, 3D materials)
- Chained toggles: strip hidden layers, recolor brand reds, resize to 512px
- Before/after previews and optional diff heatmap
- One-click download of processed output

All processing runs locally via `export2_wasm.wasm` in a dedicated worker.