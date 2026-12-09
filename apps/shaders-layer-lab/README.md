# Shaders Layer Lab

Compose real [shaders](https://shaders.com/) `5.0.1` WebGPU layers: stack effects, tune props from registry metadata, load presets, and copy JSX from `shaders/react/codegen`.

## Run

```bash
cd apps/shaders-layer-lab
bun install
bun run dev
```

WebGPU-capable Chromium recommended; without WebGPU the canvas stays transparent and the badge explains why.

## Scripts

- `bun run test` — stack model + JSX serializer unit tests
- `bun run typecheck` / `bun run build` — static production build
- `bun run audit:lockfile` — 72-hour publish-age audit (`lockfile-age-audit.json`)