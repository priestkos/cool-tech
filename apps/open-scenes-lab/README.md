# Open Scenes Lab

Cool-tech wrapper around vendored [Open Scenes](https://github.com/egeozin/open-scenes) at commit `d02d4e110444ad64c0930fad98c2be6a3312b549` (MIT). See `UPSTREAM.md` for pin details.

## Run

```bash
cd apps/open-scenes-lab
bun install
bun run dev
```

Open `http://127.0.0.1:5173` — Vite serves the lab UI; the upstream director listens on `127.0.0.1:8731` and is proxied at `/viewer`, `/api`, and `/scenes`.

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