# TLA-ts Lab

Interactive **TLA-ts Formal Verification Workbench** for `priestkos/cool-tech`. Edit TypeScript state machines, transpile with real [`tla@0.0.21`](https://www.npmjs.com/package/tla/v/0.0.21), and model-check invariants with counterexample traces.

## Why not static hosting?

`compile()` records a Node 26 host realm and cannot run in the browser or on Bun. This demo runs a small **Bun API** that spawns a **Node 26** worker for `compile` + `check`. It is listed under **Not yet deployed** in the Cloudflare Pages index (`scripts/make-index.mjs`).

## Requirements

- [Bun](https://bun.sh) ≥ 1.4.4
- **Node.js 26.x** for `compile()` host capture. `resolveNode26Bin()` uses `TLA_TS_NODE_BIN` when that path exists, then `~/.nvm/versions/node/v26.15.1/bin/node`, `~/.nvm/versions/node/v26.14.0/bin/node`, and `/usr/local/bin/node26`. It does not search `PATH`.

## Develop

```bash
cd apps/tla-ts-lab
bun install
bun run dev
```

`bun run dev` starts the Bun API and Vite. The API listens on `http://127.0.0.1:3951` (`TLA_TS_LAB_API_PORT`). Vite proxies `/api` to that port.

`bun run preview` starts the same API and `vite preview` on `127.0.0.1:4173`. `vite.config.ts` sets `server.proxy` only, so preview does not forward `/api`.

## API

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/status` | `ready` is true when a Node 26 binary was resolved. Reports `tla@0.0.21`. |
| POST | `/api/verify` | JSON `{ source, fileName }`. `Content-Length` over 120_000 returns 413. Source over 96 KB is rejected. At most two verify jobs run at once. |

## Scripts

| Script | Purpose |
|--------|---------|
| `bun run dev` | Bun API + Vite |
| `bun run build` | Production frontend build |
| `bun run preview` | Bun API + `vite preview` on port 4173 |
| `bun run test` | Preset verification + unit tests (Node 26) |
| `bun run smoke` | Playwright smoke (dev server must be running) |
| `bun run audit:lockfile` | 72h lockfile age audit |
| `bun audit` | Dependency advisories |

## Upstream

See [`UPSTREAM.md`](./UPSTREAM.md) for `tla@0.0.21` provenance and runtime notes.