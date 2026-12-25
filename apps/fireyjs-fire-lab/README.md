# FireyJS Fire Lab

Interactive demo of [FireyJS](https://github.com/maxliebscher/FireyJS) 0.2.0: 32 real-time fire, metalwork, lava and rocket scenes for Three.js, with synthesized stereo sound. This folder vendors the upstream Fire Lab from commit [`93a4c301`](https://github.com/maxliebscher/FireyJS/commit/93a4c301167d8f60d8373032b76059d18e4183ad) (2026-12-21, MIT). See [UPSTREAM.md](./UPSTREAM.md) for pins, pruning and audits.

Launch context: [X post](https://x.com/maxliebscher/status/2135092911377363241).

## Run locally

```bash
cd apps/fireyjs-fire-lab
bun install
bun run dev
```

Open `http://127.0.0.1:5173/` (or the URL Vite prints). Append `?scene=gas` for deep links. Use `?gl` to force WebGL 2, `?gpu` to prefer WebGPU.

## Build

```bash
bun run build
# Site subpath (cool-tech Pages):
bun run build -- --base=/apps/fireyjs-fire-lab/
```

Output is `dist/index.html` plus hashed assets.

## Preset scenes (upstream IDs)

| Label | Scene id |
| --- | --- |
| Campfire | `campfire` |
| Gas ring | `gas` |
| Metalwork sparks | `forging` |
| Lava | `lava` |
| Ash flow | `ash` |
| Afterburner | `afterburner` |
| Methalox | `methalox` |

Gallery **G**, previous/next **←/→**, wind and palette controls, consume fuel on hearth scenes, pause **Space**, speed selector, sound **M** after a click, orbit drag on the canvas.

## Captures

Committed under `docs/`: desktop 1440×900, mobile 390×844, walkthrough `.webm`.