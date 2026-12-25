# Upstream: ExcaliFlow (awesome-llm-apps)

| Field | Value |
| --- | --- |
| Repository | https://github.com/Shubhamsaboo/awesome-llm-apps |
| Path | `advanced_llm_apps/excaliflow` |
| License | Apache-2.0 (`vendor/awesome-llm-apps-LICENSE`) |
| Pin | [`25204d2ca9b7766bbb1b1a6f1b7a9ea90ef5c95d`](https://github.com/Shubhamsaboo/awesome-llm-apps/commit/25204d2ca9b7766bbb1b1a6f1b7a9ea90ef5c95d) |
| Committed (UTC) | 2026-12-20T19:50:52Z |

## Vendored files (import graph only)

The lab loads `public/excaliflow/index.html` in a same-origin iframe and runs `verify.js` / `server.js` in tests. These upstream files are copied verbatim (then fonts localized in `index.html` only):

- `index.html` → `index.pristine.html` + rewritten `index.html`
- `verify.js`, `server.js`, `package.json`, `README.md`
- Local font bundles under `public/excaliflow/fonts/` (not in upstream tree)

**Not vendored** (unreachable from the lab shell): `mcp-app/`, `test-ai-proxy.cjs`, and other repo paths outside `excaliflow/`.

### Lab-only patches (CodeQL)

Upstream bytes in `index.pristine.html` are unchanged. Minimal deltas on `verify.js` (case-insensitive `<script>` extraction for tests) and `server.js` (Ollama chat `fetch` via `new URL('/api/chat', …)` after host allowlist) — see pinned SHA-256 in `engine.test.ts`.

## npm toolchain (lab shell)

See `lockfile-age-audit.json` — cutoff before `2026-12-22T11:29:00Z`, `bun audit` clean. Overrides include `hono@4.13.28`, `vite@8.3.7`.

## Upstream delta vs previous pin (`fba2c90c`)

- Blank-canvas default; starter template menu removed (`verify.js` asserts no `loadTemplate`).
- Multi-canvas dock uses `#bottomAddTabBtn` / `#bottomForkTabBtn`; tab stepping via `window.stepCanvasTab`.
- Ghost Tab AI + BYOK fetch URLs remain in engine JS (user-triggered only); font CDNs stripped in the lab rewrite.