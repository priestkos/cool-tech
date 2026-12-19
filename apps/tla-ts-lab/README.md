# TLA-ts Lab

Interactive **TLA-ts Formal Verification Workbench** for `priestkos/cool-tech`. Edit TypeScript state machines, transpile with real [`tla@0.0.21`](https://www.npmjs.com/package/tla/v/0.0.21), and model-check invariants with counterexample traces.

## Why not static hosting?

`compile()` records a Node 26 host realm and cannot run in the browser or on Bun. This demo runs a small **Bun API** that spawns a **Node 26** worker for `compile` + `check`. It is listed under **Not yet deployed** in the Cloudflare Pages index (`scripts/make-index.mjs`).

## Requirements

- [Bun](https://bun.sh) ≥ 1.4.4
- **Node.js 26.x** on `PATH` or `TLA_TS_NODE_BIN` (TLA-ts host capture)

## Develop

```bash
cd apps/tla-ts-lab
bun install
bun run dev
```

Open the Vite URL (default `http://127.0.0.1:5173`). API listens on `http://127.0.0.1:3951`.

## Scripts

| Script | Purpose |
|--------|---------|
| `bun run dev` | Bun API + Vite |
| `bun run build` | Production frontend build |
| `bun run test` | Preset verification + unit tests (Node 26) |
| `bun run smoke` | Playwright smoke (dev server must be running) |
| `bun run audit:lockfile` | 72h lockfile age audit |
| `bun audit` | Dependency advisories |

## Upstream

See [`UPSTREAM.md`](./UPSTREAM.md) for `tla@0.0.21` provenance and runtime notes.