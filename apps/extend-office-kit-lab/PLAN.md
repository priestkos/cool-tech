# Extend Office Kit Lab — plan

## Goal

Ship a static Vite + React lab that demonstrates pinned `@extend-ai/*` Office Kit packages parsing and rendering DOCX, XLSX, and PPTX locally in the browser.

## MVP (single user)

- Bundled samples plus drag/drop upload (no network upload).
- Word / Excel / PowerPoint tabs with side-by-side viewer and editor (PPTX viewer-only).
- Parse timing panel and expandable JSON/block inspector.
- Chart SVG preview on Excel sample.
- Docs captures and tracking record for `priestkos/cool-tech`.

## Out of scope

- `@extend-ai/office-agent-kit` (paid).
- Export² demo (scheduled Dec 27).
- Server-side parsing or API keys.

## Stack

- Bun + Vite 8.4.5 + React 19.3.1.
- `@extend-ai/pages`, `slides`, `react-docx@0.16.0`, `react-xlsx`, `react-pptx` (exact pins in `package.json`).
- Playwright 1.66.1 for capture script only.

## Tasks

1. Scaffold app + `bunfig.toml` + exact dependency pins.
2. Vendor samples (upstream XLSX/PPTX + generated DOCX via `serializeDocx` path).
3. Word/Excel/PPT panels with WASM timings.
4. Build under `/apps/extend-office-kit-lab/` base; `bun audit` + lockfile age audit.
5. Playwright captures to `docs/` and `/opt/cursor/artifacts/`.

## Deferred

- Cloudflare deploy tuning beyond monorepo `build-site.sh`.
- ODT/ODP deep testing beyond upload accept list.