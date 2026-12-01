# Third-party licenses — ExcaliFlow Flow Lab

## ExcaliFlow engine (awesome-llm-apps)

- **Source:** https://github.com/Shubhamsaboo/awesome-llm-apps/tree/main/advanced_llm_apps/excaliflow  
- **Pin:** `fba2c90c568b3a61d8080be5cee38ed6908d8779` (2026-10-17)  
- **License:** Apache-2.0 (full text in `vendor/awesome-llm-apps-LICENSE`)  
- **Files:** `public/excaliflow/index.pristine.html`, `verify.js`, `README.md`, `package.json`, `server.js` — unmodified bytes per upstream SHA-256. `index.html` differs only by local font URLs.

## Excalidraw sketch fonts (MIT)

Extracted from npm tarballs (not installed as dependencies):

- `@excalidraw/excalidraw@0.18.0` — Excalifont woff2  
- `@excalidraw/excalidraw@0.17.6` — Virgil, Cascadia woff2

## Google-hosted UI families

WOFF2 files vendored under `public/excaliflow/fonts/google/woff2/` with a localized `fonts.css`. Original families: Assistant, Architects Daughter, Caveat, Geist, Geist Mono, Inter, Nunito, Patrick Hand. Check each font’s OFL/SIL/Apache terms on Google Fonts.

## Lab dependencies

See `package.json` and `bun.lock` for application shell packages (React, Vite, shadcn/ui, Tailwind, etc.) under their respective npm licenses.