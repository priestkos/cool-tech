# Gaussian Splat Lite Lab

Static Vite demo for [Gaussian Splat Lite](https://github.com/WilliamLiu-1997/Gaussian-Splat-Lite) (`gaussian-splat-lite@1.11.1`): bundled PLY/RAD samples, user file loading, WebGPU/WebGL2 toggle, RAD streaming LOD HUD, and in-browser PLY/SPZ → RAD/SOG conversion.

```bash
cd apps/gaussian-splat-lite-lab
bun install
bun run dev
```

- `bun run build` — generates assets, typechecks, production bundle
- `bun test` — unit tests for scene list, file types, converter state
- `bun run audit:lockfile` — writes `lockfile-age-audit.json`

COOP/COEP headers are set in `vite.config.ts` for the converter workers.