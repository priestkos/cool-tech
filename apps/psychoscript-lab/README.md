# Psychoscript Lab

Offline lab for the real [**psychoscript**](https://www.npmjs.com/package/psychoscript) **0.20.0** confined JS VM (MIT, OpenCode / anomalyco). Independent cool-tech demo — **not** official upstream software.

## Commands

```bash
cd apps/psychoscript-lab
bun install
bun run dev          # Vite UI + Bun API (localhost only)
bun test
bun run typecheck
bun run build        # prints gzip sizes for dist assets
bun run smoke        # Playwright desktop + mobile smoke (starts servers)
```

| Script | Purpose |
|--------|---------|
| `bun run dev` | `scripts/dev.ts` → `server/index.ts` on `127.0.0.1:4177` + Vite with `/api` proxy |
| `bun test` | psychoscript suspend/resume/fork/escape tests |
| `bun run build` | `tsc -b && vite build` |
| `bun run smoke` | 1440×900 and 390×844, focus/overflow/console/external-request checks |

## Local API security

The API binds loopback and accepts JSON writes with a per-process token and matching loopback Host/Origin; Vite preserves Host when proxying. Request bodies are capped at 2 MiB and 30 seconds; four requests and eight sessions may be active at once. Sessions expire after 30 seconds, are interrupted on expiry and removed on completion. A local process can obtain the token; the API is not a remote service. VM resource limits do not provide OS-level isolation.

## Architecture

- **Bun server** runs `psychoscript` with `Host.fn` / `Host.namespace` mock tools: `weather.get`, `weather.poll` (slow idempotent async), `search.query`, `todo.*`, optional `tools.slowWrite` (non-idempotent).
- **Vite + React** editor, live tool-call log, pause/download `.psnap`, resume (parent), **resume via `Bun.spawn` child** (`scripts/resume-child.ts`), fork sunny vs rainy, corrupt-byte `SnapshotError`, escape probes, About panel.
- No interpreter in the browser bundle; no runtime network or API keys.

## Static host

This lab does not run on the Cloudflare Pages site. `src/lib/api.ts` posts to root paths (`/api/run`, `/api/resume`, and the other `/api/*` routes). `bun run dev` is what serves them: `scripts/dev.ts` starts `server/index.ts` on `127.0.0.1:4177` (`PSYCHOSCRIPT_LAB_API_PORT`) and Vite proxies `/api` to that process. `bun run build` emits the React shell only. The app is in the `PENDING` list in `scripts/make-index.mjs` for that reason.

## Package provenance

Obtained from npm registry pin **`psychoscript@0.20.0`** (published `2026-12-13T00:23:17.955Z`). See `dependency-evidence.json` and `lockfile-age-audit.json`.

## Credits

- Upstream: https://github.com/anomalyco/psychoscript  
- Site: https://psychoscript.com  
- Launch: https://x.com/opencode/status/2125702030832349374  

MIT — see `THIRD_PARTY_LICENSES.md` and the in-app About panel.