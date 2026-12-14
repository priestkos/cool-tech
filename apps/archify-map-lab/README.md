# Archify Map Lab

Lab shell for vendored [Archify](https://github.com/tt-a1i/archify) v3.3.5 (commit `9045d283`, Apache-2.0): architecture fixture gallery, JSON validate/render, and Architecture Delta. Pin, prune list, and lab patches are in `UPSTREAM.md`.

## Run

```bash
cd apps/archify-map-lab
bun install
bun run dev
```

`bun run dev` starts Vite and `server/index.ts` together. The API listens on `127.0.0.1:3955` (`ARCHIFY_MAP_LAB_API_PORT`). Vite proxies `/api` to that port.

## API

| Method | Path | Limit |
| --- | --- | --- |
| GET | `/api/health` | reports `archify: v3.3.5` |
| GET | `/api/fixtures` and `/api/fixtures/:id` | ids resolve inside the fixtures directory |
| POST | `/api/validate-render` | JSON `{ source }`. Request body cap 600 KB. Source cap 512 KB. `diagram_type` must be `architecture`. Render timeout 120s. |
| POST | `/api/architecture-delta` | JSON `{ base, head }` strings. Same 600 KB body cap. |

Validate and render spawn `vendor/archify/bin/archify.mjs` with `process.execPath` in a private temp directory. Delta calls `compareArchitecture` / `architectureDeltaChangeRows` from the vendored module. The diagram iframe uses `sandbox="allow-scripts allow-same-origin"`.

## Scripts

- `bun test` — fixtures, paths, and lab helpers
- `bun run typecheck`
- `bun run build` — static shell only; the bundle has no Archify renderer
- `bun run smoke` — Playwright, with the dev servers running
- `bun run audit:lockfile`

## Hosting

`scripts/make-index.mjs` lists this app as PENDING. Pages has no Bun process for `/api/validate-render` or `/api/architecture-delta`.
