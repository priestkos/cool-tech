# Upstream: ExcaliFlow (awesome-llm-apps)

| Field | Value |
| --- | --- |
| Repository | https://github.com/Shubhamsaboo/awesome-llm-apps |
| Path | `advanced_llm_apps/excaliflow` |
| License | Apache-2.0 (`vendor/awesome-llm-apps-LICENSE`) |
| Pin | [`25204d2ca9b7766bbb1b1a6f1b7a9ea90ef5c95d`](https://github.com/Shubhamsaboo/awesome-llm-apps/commit/25204d2ca9b7766bbb1b1a6f1b7a9ea90ef5c95d) |
| Committed (UTC) | 2026-12-20T19:50:52Z |

## Vendored files (runtime import graph)

The static lab loads `public/excaliflow/index.html` in a same-origin iframe. Only assets reachable from that page are copied into `public/`:

- `index.html` — upstream single-file studio with **lab-only** font URL rewrites (no other structural edits)
- `fonts/google/` — local Google Fonts bundle (`fonts.css`, `woff2/*`)
- `fonts/excalidraw/` — Excalifont, Virgil, Cascadia `.woff2` referenced from `index.html`

**Not vendored** (never loaded by the built app): upstream `verify.js`, `server.js`, `package.json`, `README.md`, `.gitignore`, and repo paths such as `mcp-app/`, `test-ai-proxy.cjs`.

Font rewrites are applied with `bun scripts/rewrite-engine-fonts.ts` after copying fresh `index.html` from the pin.

## npm toolchain (lab shell)

See `lockfile-age-audit.json` — cutoff before `2026-12-22T11:29:00Z`, `bun audit` clean. Overrides include `hono@4.13.28`, `vite@8.3.7`.

## Upstream delta vs previous pin (`fba2c90c`)

- Blank-canvas default; starter template menu removed.
- Multi-canvas dock uses `#bottomAddTabBtn` / `#bottomForkTabBtn`; tab stepping via `window.stepCanvasTab`.
- Ghost Tab AI + BYOK fetch URLs remain in engine JS (user-triggered only); font CDNs stripped in the lab rewrite.