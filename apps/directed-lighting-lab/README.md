# Directed Lighting Lab

Interactive lab for the real [directed-lighting](https://github.com/directed-games/directed-lighting) WebGPU kit (MIT), vendored at commit `41f8a54e0c8e8f7abe83224946d979c5e20f8009`.

## Commands

```bash
cd apps/directed-lighting-lab
bun install
bun run dev
bun run test
bun run typecheck
bun run build
```

## What it shows

- Drop-in coexist scene (`createDirectedLighting`) with before/after `rig.setEnabled()`
- Seven shipped look themes, JSON export, and `?look=` restore on load
- Post stack and volumetric/god-ray toggles, time-of-day via `rig.daylight`
- Live `rig.check()` integration panel and WebGPU availability badge

Upstream details: `UPSTREAM.md`.

Independent demo — not affiliated with directed-games.