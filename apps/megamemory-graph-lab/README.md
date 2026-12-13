# MegaMemory Graph Lab

Local, **offline-after-install** lab around the real [`megamemory@1.6.2`](https://www.npmjs.com/package/megamemory/v/1.6.2) package ([MIT](https://github.com/0xK3vin/MegaMemory)). The app seeds a sample knowledge graph through official `createConcept` / `link` / `understand` tools, exposes ranked semantic search in a React shell, and embeds the **official** MegaMemory d3-force explorer (`vendor/explorer/index.html` from upstream 1.6.2).

**Not static-hostable.** This demo needs Bun/Node, native `libsql`, and in-process ONNX embeddings. Do not deploy to Cloudflare Pages/Workers or other paid edge backends for this lab.

## Quick start

```bash
cd apps/megamemory-graph-lab
bun install
bun run dev
```

- **Vite shell:** http://localhost:5173/
- **Lab API + explorer:** http://127.0.0.1:8791/ (proxied from Vite at `/api`, `/explorer`, `/vendor`)

### Other commands

| Command | Purpose |
|---------|---------|
| `bun run lab` | Lab API + official explorer only |
| `bun run vite` | React shell only |
| `bun test` | Integration tests (real megamemory APIs, vendored assets) |
| `bun run typecheck` | `tsc` for client + server |
| `bun run build` | Production client bundle (~310 kB JS gzip ~101 kB; **model/d3 not in client bundle**) |

`bun run dev` runs `scripts/dev.ts`, which starts the lab server and Vite together.

## Architecture

- **Shell (Vite + React + shadcn/ui):** query box, ranked `understand` hits, concept details, About panel, iframe to official explorer.
- **Lab server (`server/index.ts`):** Bun.serve on port `8791` (override with `MEGAMEMORY_LAB_PORT`). Uses `megamemory/dist/db.js`, `tools.js`, `embeddings.js` — no clean-room store.
- **SQLite:** `.megamemory/knowledge.db` (or `MEGAMEMORY_DB_PATH`). The reset button is disabled when a database path is configured externally.
- **Embeddings:** Before any megamemory embedding import, `server/configure-transformers.ts` sets `env.allowRemoteModels = false` and `env.localModelPath` → `vendor/models/`.
- **Explorer:** Vendored upstream HTML; d3 loaded from `vendor/d3/d3.min.js` (not cdnjs). Same `/api/graph`, `/api/search`, `/api/node/:id`, `/api/stats`, timeline, and SSE routes as upstream `megamemory serve`.

## Package provenance

| Artifact | Pin |
|----------|-----|
| npm megamemory | `1.6.2` — integrity `sha512-9S7w8NTejx9mXPMv4baKTrgg2t8auS8XfhMhz4ARVaRyHmrzzOXr6SgdZczb8PcPMHXYeZA8OGGjhcXDnwTM4Q==` |
| Git release | Tag `v1.6.2` → commit `e0bb3c270d7fb4f6f280ae4685e0c538eb225d93` |
| MiniLM model | HF revision `751bff37182d3f1213fa05d7196b954e230abad9`; `onnx/model_quantized.onnx` sha256 `afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1` (~23 MB, vendored under `vendor/models/`, **not** bundled into Vite) |
| d3 | `7.9.0` min bundle sha256 `f2094bbf6141b359722c4fe454eb6c4b0f0e42cc10cc7af921fc158fceb86539` |

Upstream credits:

- https://github.com/0xK3vin/MegaMemory
- https://github.com/0xK3vin/MegaMemory/releases/tag/v1.6.2
- https://huggingface.co/Xenova/all-MiniLM-L6-v2/tree/751bff37182d3f1213fa05d7196b954e230abad9
- https://x.com/tom_doerr/status/2127100947058905422

See `THIRD_PARTY_LICENSES.md` for license text references.

## 3-day rule (72h minimum package age)

`bunfig.toml` sets `[install] minimumReleaseAge = 259200`. Exact pins in `package.json`; committed `bun.lock`.

Verified at evidence check **2026-11-30** (cutoff **2026-11-27T12:32:25Z**). Key pins:

- `megamemory@1.6.2` — published 2026-05-03
- `@xenova/transformers@2.17.2`, `libsql@0.5.29`, React/Vite/shadcn stack per brief
- Youngest preview lock entry: `postcss@8.5.34` (eligible, ~75h before official now)
- `protobufjs@6.11.6` postinstall may be blocked by Bun as untrusted — expected, safe

Recheck ages before bumping any dependency.

## Independent demo

This repository demo is **not** affiliated with or endorsed by 0xk3vin. It is for local development and learning only.

## Media

- `docs/screenshot.png` — desktop UI with explorer
- Demo video attached on the pull request (see repo PR assets)