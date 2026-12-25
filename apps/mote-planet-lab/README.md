# Mote Planet Lab

Interactive lab build of [**mote**](https://github.com/3merillon/mote) (MIT) — a WebGPU engine that draws a whole Earth as Gaussian splats generated on the GPU from a density field, with no training.

- **Upstream pin:** `30d4bf3f0c1a02922ed5a49c8003cacb84ddb804` (2026-12-21, includes hull merging / separable refine from PR #5).
- **Live upstream demo:** [mote.gs](https://mote.gs) (newer than this pin).
- **Launch post:** [X / @3merillon](https://x.com/3merillon/status/2134350463088853272).

## Run locally

```bash
cd apps/mote-planet-lab
bun install
bun run dev
```

Open `http://127.0.0.1:5200`. Production build (monorepo subpath):

```bash
bun run build -- --base=/apps/mote-planet-lab/
```

## WebGPU and GPU memory

Desktop **Chrome or Edge 157+** with:

- `atomic-vec2u-min-max` (64-bit atomics)
- `subgroups`
- `texture-formats-tier1`
- `float32-filterable`
- `maxComputeWorkgroupStorageSize` ≥ 25 KiB

No fallback path at this upstream commit. **Firefox, Safari, and phones cannot run it yet** (per upstream).

GPU memory is about **5 GB at 1920×1080**, of which the ground store uses **3.8 GB** (`?room=2` default). `?room=1` halves the store (~1.9 GB share). If allocation fails, mote shows its own “no room” message and a link to `?room=1`.

## Lab controls

A small strip (top-right) adds flight presets (`window.mote.camera`), links to the planet, `?scene=marbles`, and `?room=1`, plus a WebGPU feature banner. The real mote panel, help text, and canvas behaviour are unchanged.

## Address options (upstream)

- `?scene=marbles` — 10.5 M marble splats
- `?splats=20` — marbles scene density (marbles only)
- `?height=1440` — internal render height
- `?room=1` or `?room=2` — ground store size multiplier

## Compliance

- Bun with `minimumReleaseAge = 259200` (72 h); see `lockfile-age-audit.json` and `UPSTREAM.md`.
- Vendored upstream sources only; check/bench pages and unused shaders pruned.

## Verification on this VM

Software WebGPU (Chrome + SwiftShader) **does not** expose `atomic-vec2u-min-max` or `texture-formats-tier1`, so captures show mote’s unsupported-card page — not a hosting issue. See `docs/SOFTWARE_GPU.md` and `docs/capture-summary.json`.