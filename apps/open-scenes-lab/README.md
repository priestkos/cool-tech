# Open Scenes Lab

Cool-tech wrapper around vendored [Open Scenes](https://github.com/egeozin/open-scenes) at commit `d02d4e110444ad64c0930fad98c2be6a3312b549` (MIT). See `UPSTREAM.md` for pin details.

## Run

```bash
cd apps/open-scenes-lab
bun install
bun run dev
```

Open `http://127.0.0.1:5173`. `scripts/dev.ts` spawns `node vendor/open-scenes/server/director.mjs` on `127.0.0.1:8731` (`OPEN_SCENES_DIRECTOR_PORT`, passed as `PORT`) and Vite proxies `/viewer`, `/api`, and `/scenes`. Node has to be on `PATH`.

## Tests

```bash
bun test
bun run typecheck
bun test ../scripts/make-index.test.mjs   # from repo root: bun test scripts/make-index.test.mjs
bun run audit:lockfile
```

Software-GPU smoke (with dev server running):

```bash
bun run smoke
```

Scenes bundled: `02a-night-laundry`, `01c-dusk-corner`.

## Hosting

`scripts/make-index.mjs` lists this app as PENDING. The director, scene bundles, SSE bootstrap, and signed blob routes stay on the local Node process. A static page has no `/api` backend.