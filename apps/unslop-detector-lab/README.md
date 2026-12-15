# unslop-anything Detector Lab

Browser lab for the real [`unslop-anything@3.5.0`](https://www.npmjs.com/package/unslop-anything) detector (`scanSource`, `rules`). The UI edits fixtures, switches platform, and exports JSON and SARIF. Provenance is in `UPSTREAM.md`.

## Run

```bash
cd apps/unslop-detector-lab
bun install
bun run dev
```

`bun run dev` starts Vite and `server/index.ts`. The API listens on `127.0.0.1:5188` (`UNSLOP_LAB_API_PORT`). Vite proxies `/api` there. The detector is loaded with `createRequire` from `node_modules/unslop-anything/skills/unslop-anything/scripts/detect.js`, so it does not run inside the Vite bundle.

## API

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/health` | `upstream: unslop-anything@3.5.0` |
| GET | `/api/rules` | optional `platform` (`web`, `mobile`, `universal`) and `q` |
| POST | `/api/detect` | JSON `{ code, filename, platform }`. Returns findings, score, JSON, and SARIF. |

POST requires a loopback `Origin` (`localhost`, `127.0.0.1`, or `[::1]`; a missing `Origin` is allowed) and `Content-Type: application/json`. `code` is capped at 100 KB. `filename` must be a basename whose extension the detector accepts (`.tsx`, `.jsx`, `.ts`, `.js`, `.mjs`, `.cjs`, `.vue`, `.svelte`, `.astro`, `.html`, `.htm`, `.css`, `.scss`, `.less`, `.kt`, `.swift`, `.dart`, `.xml`).

## Scripts

- `bun test` — server and `src` tests
- `bun run typecheck`
- `bun run build` — static shell; scans still need the API
- `bun run smoke`
- `bun run audit:lockfile`

## Hosting

`scripts/make-index.mjs` lists this app as PENDING. A static host cannot load the Node detector module.
