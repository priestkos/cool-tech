# AllWeatherJS Storm Lab

Interactive valley storm demo using vendored [AllWeatherJS](https://github.com/maxliebscher/AllWeatherJS) **0.2.1** (`4876307`). Storm-front scrubbing, wind and precipitation, seasons, branching lightning with distance-delayed stereo thunder, and live wetness/runoff readouts.

## Run locally

```bash
cd apps/allweatherjs-storm-lab
bun install
bun run dev
```

## Scripts

| Command | Purpose |
|---------|---------|
| `bun run build` | Production build (default base `/`) |
| `bun run build -- --base=/apps/allweatherjs-storm-lab/` | Pages-style base path |
| `bun run typecheck` | TypeScript |
| `bun test src/lib` | Lab logic unit tests |
| `bun run audit:lockfile` | 72h lockfile age audit + `bun audit` record |
| `bun run smoke` | Playwright smoke (software GPU) |
| `bun run capture:docs` | Screenshots + demo video under `docs/` |

Static Vite app — no backend. `probeGpuCapability()` requires WebGPU or WebGL 2. The runner tries a WebGPU adapter first and otherwise constructs the vendored `WebGLRenderer`. Audio starts only after **Enable spatial audio** or **Trigger branching lightning** (user gesture).

See `UPSTREAM.md` for vendored commit, paths, and pruning.