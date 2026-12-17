# Evangelion UI Control Room

Static NERV-style dashboard demo built from the pinned [Evangelion UI](https://www.ff.bio/ui/evangelion) shadcn registry (MIT).

```bash
cd apps/evangelion-ui-control-room
bun install
bun run dev
```

## Scripts

- `bun run vendor:registry` — re-download and hash-verify registry files
- `bun test` — theme / alarm / telemetry unit tests
- `bun run smoke` — Playwright smoke (1440×900 and 390×844, no external requests)
- `bun run capture:docs` — screenshot + video under `docs/`
- `bun run build -- --base=/apps/evangelion-ui-control-room/` — production build