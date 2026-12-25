# ExcaliFlow Flow Lab

Independent, offline lab around the real **ExcaliFlow** single-file studio from [awesome-llm-apps](https://github.com/Shubhamsaboo/awesome-llm-apps/tree/main/advanced_llm_apps/excaliflow) at git commit [`25204d2ca9b7766bbb1b1a6f1b7a9ea90ef5c95d`](https://github.com/Shubhamsaboo/awesome-llm-apps/commit/25204d2ca9b7766bbb1b1a6f1b7a9ea90ef5c95d) (Apache-2.0, 2026-12-20). Hand-drawn diagrams with animated flows, multi-canvas tabs, Ghost Tab AI (BYOK), and PNG/WebM export — wrapped in Bun + Vite + React + shadcn with **zero runtime font CDN**.

## Commands

```sh
cd apps/excaliflow-flow-lab
bun install
bun run dev
bun run typecheck
bun test
bun run audit:lockfile
bun run build
```

## Architecture

- **Engine:** `public/excaliflow/index.html` (official UI + renderer). Only font / Google Fonts URLs were rewritten to `fonts/excalidraw/` and `fonts/google/` (see `scripts/rewrite-engine-fonts.ts`).
- **Shell:** React chrome loads the engine in a same-origin iframe. Lab buttons click official controls (`#flowModeGrid`, `#bottomAddTabBtn`, `#btnSavePng`, `#btnRecordVideo`, …).
- **Vendored runtime graph:** `public/excaliflow/index.html` and everything it loads: `public/excaliflow/fonts/google/*` and `public/excaliflow/fonts/excalidraw/*.woff2`. Upstream Node helpers (`server.js`, `verify.js`, `package.json`, `README.md`, …) are **not** shipped in the static build.

Repo `LICENSE` at the pin: `c71d239df91726fc519c6eb72d318ec65820627232b2f796219e87dcf35d0ab4` (in `vendor/awesome-llm-apps-LICENSE`).

## 72h lockfile gate

`bunfig.toml` sets `minimumReleaseAge = 259200`. See `lockfile-age-audit.json` (cutoff `2026-12-22T11:29:00Z`, `bun audit` clean). Toolchain pins include `vite@8.3.7`, `hono@4.13.28` (override).

## Credits

- [ExcaliFlow](https://github.com/Shubhamsaboo/awesome-llm-apps/tree/main/advanced_llm_apps/excaliflow) — Apache-2.0  
- [Pin commit](https://github.com/Shubhamsaboo/awesome-llm-apps/commit/25204d2ca9b7766bbb1b1a6f1b7a9ea90ef5c95d)

This demo is **not** official. Font licenses: `THIRD_PARTY_LICENSES.md`, full upstream notes: `UPSTREAM.md`.