# WeedsJS Meadow Lab

Interactive lab for vendored [WeedsJS](https://github.com/maxliebscher/WeedsJS) 0.14.0 (`538864c`): biomes, row crops, grass styles, wind, LOD, and rolling-ball contact. Pin and vendored paths are in [UPSTREAM.md](./UPSTREAM.md).

## Run

```bash
cd apps/weedsjs-meadow-lab
bun install
bun run dev
```

```bash
bun run typecheck
bun test src/lib
bun run build
bun run build -- --base=/apps/weedsjs-meadow-lab/
bun run preview
bun run smoke
bun run capture:docs
bun run audit:lockfile
```

## GPU

`probeGpuCapability()` requires WebGPU or WebGL 2. The meadow runner constructs `THREE.WebGPURenderer` and can set `forceWebGL` to use the WebGL backend. The page is otherwise a static Vite app with no server.

## Hosting

The site build runs `tsc -b && vite build` with `--base=/apps/weedsjs-meadow-lab/`.
