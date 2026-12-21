# Evangelion UI Control Room

Static NERV-style dashboard from the pinned [Evangelion UI](https://www.ff.bio/ui/evangelion) shadcn registry (MIT). Snapshot hash, kept files, and prune list are in [UPSTREAM.md](./UPSTREAM.md).

## Run

```bash
cd apps/evangelion-ui-control-room
bun install
bun run dev
```

`postinstall` runs `node scripts/patch-three-uuid.mjs`, which rewrites three's `generateUUID` to `crypto.getRandomValues`.

## Scripts

- `bun run vendor:registry` — re-download and hash-verify registry files
- `bun test src` — theme / alarm / telemetry unit tests
- `bun run typecheck`
- `bun run smoke` — Playwright smoke (1440×900 and 390×844)
- `bun run capture:docs` — screenshot + video under `docs/`
- `bun run build -- --base=/apps/evangelion-ui-control-room/` — production build
- `bun run audit:lockfile`

## GPU

The topo map constructs `THREE.WebGLRenderer`. If that fails, the map sets `webglFailed` and shows its fallback. The rest of the dashboard is static React with no API.
