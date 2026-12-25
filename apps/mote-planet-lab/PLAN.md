# Mote Planet Lab — plan

## Goal

Ship the real **mote** WebGPU planet (`30d4bf3`) inside `priestkos/cool-tech` with a small lab control strip, dependency compliance, and honest GPU verification captures.

## MVP (in scope)

- Vendored, pruned upstream TypeScript + WGSL; Vite build with subpath `--base=/apps/mote-planet-lab/`.
- Lab strip: flight presets via `window.mote.camera`, links for planet / marbles / `?room=1`, GPU feature banner.
- `UPSTREAM.md`, `lockfile-age-audit.json`, `tracking/mote-planet-lab.json`, PR with screenshot + video.

## Out of scope

- 32-bit atomics fallback, alternative engines, merging, Cloudflare deploy tweaks, upstream cherry-picks.

## Tasks

1. Vendor import graph only; prune check/bench/assets.
2. Pin deps (72h rule); `bun install`, audit, build with base path.
3. Probe WebGPU; capture desktop/mobile + walkthrough on software GPU.
4. Open PR **Demo: Mote Planet Lab** (no merge).

## Stack

- **Bun** + **Vite 8.4.5** + **TypeScript 5.8.3** — matches upstream build; monorepo convention.

## Deferred

- Cloudflare Pages preview path (optional per AGENTS.md).