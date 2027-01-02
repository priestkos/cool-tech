# Bones Scene Lab

Static lab for the [Bones](https://bloodandbones.dev) engine (**v0.10.0**): Blood-built WebGPU browser scenes in iframes, with a scene picker, text recipe panel, seed control, and FPS / frame-time readout from `bones.perf()`.

Upstream provenance and build steps: [UPSTREAM.md](./UPSTREAM.md).

## Run locally

```bash
cd apps/bones-scene-lab
bun install
bun run dev
```

Production build (site base path):

```bash
bun run build -- --base=/apps/bones-scene-lab/
bun run preview
```

First WASM compile after a cold load can take a few minutes on software GPU; use preview for verification.

## Scripts

| Script | Purpose |
| ------ | ------- |
| `bun test` | Scene registry unit tests |
| `bun run audit:lockfile` | 72h lockfile age gate |
| `bun run smoke` | Headless preview smoke (software GPU) |
| `bun run capture:docs` | Screenshot + walkthrough video for PR media |

Chromium flags for CI/software rendering live in `scripts/software-chromium-args.ts` (ANGLE GL path). Headless smoke/capture open the shell with `?softwareGpu=1` so iframe URLs get Bones’ software path only in CI—not for normal visitors.

## Scenes

- **Meadow** — meadow letters web scene
- **Town** — procedural town from a one-line `RECIPE`
- **Terrain** / **Foliage** — `LAND=` text on `terrain_demo` (foliage sets `PLANTS=1`)
- **Sky** — `start_flight` rings and atmosphere (WASD + mouse)

Recipe text is stashed in `sessionStorage` and injected as meta `bones-set` inside each scene `index.html` (see `src/lib/bones-recipe-bridge.ts`), so multiline `LAND` / `RECIPE` strings do not blow URL limits. Seeds and render flags still ride on the iframe query (`src/lib/bones-frame-url.ts`).