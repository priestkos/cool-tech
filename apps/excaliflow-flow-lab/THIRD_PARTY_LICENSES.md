# Third-party licenses — ExcaliFlow Flow Lab

## ExcaliFlow engine (awesome-llm-apps)

- **Source:** https://github.com/Shubhamsaboo/awesome-llm-apps/tree/main/advanced_llm_apps/excaliflow  
- **Pin:** `25204d2ca9b7766bbb1b1a6f1b7a9ea90ef5c95d` (2026-12-20)  
- **License:** Apache-2.0 (full text in `vendor/awesome-llm-apps-LICENSE`)  
- **Files:** `public/excaliflow/index.html` (font URLs localized vs upstream) and local font assets under `public/excaliflow/fonts/`. Upstream-only Node helpers are not shipped in the static build.

## Excalidraw sketch fonts (MIT)

Extracted from npm tarballs (not installed as dependencies):

- `@excalidraw/excalidraw@0.18.0` — Excalifont woff2  
- `@excalidraw/excalidraw@0.17.6` — Virgil, Cascadia woff2

## Google-hosted UI families

WOFF2 files vendored under `public/excaliflow/fonts/google/woff2/` with a localized `fonts.css`. Original families: Assistant, Architects Daughter, Caveat, Geist, Geist Mono, Inter, Nunito, Patrick Hand. Check each font’s OFL/SIL/Apache terms on Google Fonts.

## Lab dependencies

See `package.json` and `bun.lock` for application shell packages (React, Vite, shadcn/ui, Tailwind, etc.) under their respective npm licenses.