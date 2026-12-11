# Stained Glass VFX Lab

Lab shell for the real [stained-glass-game-vfx](https://github.com/iamtechartist/stained-glass-game-vfx) sequence (pinned commit `594dfa8`): upstream shaders, models, and synthesised audio in an iframe, plus effect toggles, backend badge, and mute control.

## Run

```bash
cd apps/stained-glass-vfx-lab
bun install
bun run dev
```

Timeline scrub, pause, ¼× speed, and sound use the **vendored player bar** (two clocks in `vendor/stained-glass-game-vfx/src/stage.js`).

## Scripts

- `bun run test` — unit tests for timeline, toggles, backend, mute helpers
- `bun run build` — production static build (lab + bundled demo)
- `bun run audit:lockfile` — 72h package age audit → `lockfile-age-audit.json`

## Provenance

See `UPSTREAM.md` and `vendor/stained-glass-game-vfx/LICENSE`. Stone texture: Poly Haven **Dark Rock** (CC0).