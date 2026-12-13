# ExcaliFlow Flow Lab

Independent, offline lab around the real **ExcaliFlow** single-file studio from [awesome-llm-apps](https://github.com/Shubhamsaboo/awesome-llm-apps/tree/main/advanced_llm_apps/excaliflow) at git commit [`fba2c90c568b3a61d8080be5cee38ed6908d8779`](https://github.com/Shubhamsaboo/awesome-llm-apps/commit/fba2c90c568b3a61d8080be5cee38ed6908d8779) (Apache-2.0). Hand-drawn system diagrams with animated flows, multi-canvas tabs, templates, and PNG/WebM export — wrapped in Bun + Vite + React + shadcn with **zero runtime CDN**.

Commit [`afec4664`](https://github.com/Shubhamsaboo/awesome-llm-apps/commit/afec4664e5b187830050b0d0261ce8fcf221ecfd) (Nov 29 MCP App / AI proxy) was **not** used.

## Commands

```sh
cd apps/excaliflow-flow-lab
bun install
bun run dev          # Vite on localhost (default port 5173)
bun run typecheck
bun test
bun run verify-engine # official verify.js against vendored engine
bun run build
```

## Architecture

- **Engine:** `public/excaliflow/index.html` (official UI + renderer). `index.pristine.html` keeps the upstream bytes. Only font / Google Fonts URLs were rewritten to `fonts/excalidraw/` and `fonts/google/`.
- **Shell:** React chrome loads the engine in a same-origin iframe (`/excaliflow/index.html`). Lab buttons click official controls (`data-template`, `#flowModeGrid`, `#addCanvasTabBtn`, `#btnSavePng`, `#btnRecordVideo`, …).
- **Pages:** iframe `src` is `/excaliflow/index.html` (`useExcaliflowFrame.ts`). `bun run dev` serves `public/excaliflow/` at that path. On Pages the request hits the site root and the frame loads the site index. The shell bundle still receives `--base`.

## Upstream provenance (SHA-256 at pin)

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `index.pristine.html` | 213804 | `b1ae6a5a1d163542318176d6d16393d0f3c090a7f47377e85338e7b4bd4e81e5` |
| `verify.js` | 26180 | `5338b46435203cc915c940a0c37f7c011dcec3e670fefeb34d57f82ddc4eb811` |
| Excalifont woff2 | 24956 | `e4423b318e11432aff2e6e865e300b7ca270f92321a3f56632268fede01c1b48` |
| Virgil.woff2 | 61248 | `9976295bfe709bdea64839a4d4e9a1d436dd6eb67538399a5a0e8b8fadbcf1cf` |
| Cascadia.woff2 | 86812 | `6d27c0474bb6c7922911f90ae811918f6be943005f1c4a6ec0e5b70a2bfddf16` |

Repo `LICENSE` at the pin: `c71d239df91726fc519c6eb72d318ec65820627232b2f796219e87dcf35d0ab4` (in `vendor/awesome-llm-apps-LICENSE`).

## 3-day rule

`bunfig.toml` sets `minimumReleaseAge = 259200` (72h). Exact pins only; `bun.lock` committed. Lab stack: `react@19.3.1`, `vite@8.3.5`, `typescript@6.0.3`, `lucide-react@1.81.0`, `@types/node@26.6.11`, `tailwindcss@4.3.3`, `shadcn@4.22.1`, `happy-dom@21.0.4`. Evidence check (Nov 30, 2026): youngest transitive in preview lock was `postcss@8.5.34` (published 2026-11-27, eligible vs cutoff).

## Credits

- [ExcaliFlow](https://github.com/Shubhamsaboo/awesome-llm-apps/tree/main/advanced_llm_apps/excaliflow) — Apache-2.0  
- [Pin commit](https://github.com/Shubhamsaboo/awesome-llm-apps/commit/fba2c90c568b3a61d8080be5cee38ed6908d8779)  
- [Posts](https://x.com/Saboo_Shubham_/status/2127146950957167067) · [Posts](https://x.com/Saboo_Shubham_/status/2110957935144960331)

This demo is **not** official. Font licenses: `THIRD_PARTY_LICENSES.md`.

## Production bundle (after `bun run build`)

| Artifact | Size (approx.) |
| --- | ---: |
| Shell JS (`dist/assets/*.js`) gzip | ~85 kB |
| Shell CSS gzip | ~8 kB |
| Vendored engine + fonts (`public/excaliflow/`) | ~1.6 MB on disk (mostly local woff2) |
| Rewritten `index.html` | ~213 KB |