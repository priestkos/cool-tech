# Motion Previs Stage Lab

Static demo of **ComfyUI Motion Previs Studio** (MIT), vendored from [navarisun1982/comfyui-motion-previs-studio](https://github.com/navarisun1982/comfyui-motion-previs-studio) at commit [`953c80f`](https://github.com/navarisun1982/comfyui-motion-previs-studio/commit/953c80ff057b7a98cafd16fe93fe2a6798bb65cd). Provenance: `UPSTREAM.md`.

Buzz: [X post](https://x.com/cutetoxicguy/status/2127334322491572376)

## Commands

```bash
cd apps/motion-previs-stage-lab
bun install
bun run dev       # http://127.0.0.1:5173
bun run typecheck
bun test
bun run build
bun run audit:lockfile
```

`bunfig.toml` sets `[install] minimumReleaseAge = 259200`.

## Lab behavior

- Yellow banner marks **cool-tech static lab** mode.
- ComfyUI health checks and WebSocket are disabled; **Render in ComfyUI** shows a mock JSON payload and placeholder filename.
- No outbound HTTP at runtime (app update checks forced offline).

## Site build

`package.json` `build` is `tsc -p vendor/upstream/tsconfig.json && vite build`. Root `tsconfig.json` references `vendor/upstream/tsconfig.json`. Vite `root` is `vendor/upstream`, `outDir` is the app `dist/`, and the config sets `base: './'`. `scripts/build-site.sh` treats this as a trailing `vite build`, so it runs `bun run build -- --base=/apps/motion-previs-stage-lab/` and copies `dist/` into `site-dist`.
