# WateryJS Lab

Interactive lab for [WateryJS](https://github.com/maxliebscher/WateryJS) (MIT): 21 water studies for Three.js on WebGPU and WebGL 2. Vendored upstream commit [`3218d93`](https://github.com/maxliebscher/WateryJS/commit/3218d932d4525248f0940272cbab082c363b7e18) (version 0.8.4, 2026-12-21).

Launch context: [X post](https://x.com/maxliebscher/status/2134670632516215208) · [upstream demo](https://maxliebscher.github.io/WateryJS/)

## Run locally

```bash
cd apps/wateryjs-lab
bun install
bun run dev
```

Open the URL Vite prints (add `?gl` to force WebGL 2). Default scene is **Creek**. Deep links match upstream (`?scene=`, `?study=`, `?view=`, `?q=`, `?gl`).

## Build

```bash
bun run build
bun run build -- --base=/apps/wateryjs-lab/
```

Outputs `dist/index.html` and `dist/examples/lab.html`.

## Docs / captures

Screenshots and walkthrough live under `docs/`. See `UPSTREAM.md` for vendoring, pins, and patches.