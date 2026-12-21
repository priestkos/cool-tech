# Gelatin Engine Lab

Interactive static demo of [`@gelatin/engine`](https://github.com/IanCadle/Gelatin) **1.7.3**: procedural `defineMaterial` graphs, compiled-code inspector, preset scenes, WebGPU / WebGL 2 / software renderers, spatial constraints, and PNG export.

## Run locally

```bash
cd apps/gelatin-engine-lab
bun install
bun run dev
```

Field-focused page: `field/index.html` (same bundle, `/field` entry). The field link is `` `${import.meta.env.BASE_URL}field/index.html` ``. Vite `base` is `./`.

## Checks

```bash
bun run typecheck
bun test src/lib
bun audit
bun run audit:lockfile
bun run build
bun run build -- --base=/apps/gelatin-engine-lab/
bun run smoke
bun run capture:docs
```

Vite dev uses `optimizeDeps.exclude: ['@gelatin/engine']` per upstream guidance.

## Displacement note

Vertex displacement is GPU-native on **WebGPU** only. On WebGL 2 and the CPU software renderer, the lab bakes displacement with the real `fieldGraph.evalVertexCpu` and `viewer.updateMeshVertices` (labeled in the UI).