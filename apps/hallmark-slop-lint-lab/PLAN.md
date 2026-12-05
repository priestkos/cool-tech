# Hallmark Slop-Lint Lab — plan

## Goal

Demonstrate Nutlope/Hallmark’s real `sloplint` linter, theme catalog, and audit-style reporting on deliberate sloppy vs cleaned landing fixtures, shipping as a static Vite app with build-time lint JSON.

## MVP (in)

- Fixture gallery (sloppy + cleaned HTML, self-authored).
- Build-time `sloplint --render` JSON committed under `public/lint/`.
- Client UI: tier grouping, viewport scrubber (8 widths), iframe overlays, 50-theme browser from upstream `index.json` + jpgs.
- Audit report view using upstream `before.txt` line shape grouped by Floor / Reflex / Finish.
- Vendored Hallmark at commit `04977e15f3dfd6ee4b74c887dac3eb52665d6c92`.

## Out

- Live sloplint in the browser.
- Network calls at runtime (no APIs, no CDN fonts in lab shell).
- Redesign `--before` / `--kept` workflows.

## Stack

- Bun + Vite + React + shadcn minimalist preset.
- `puppeteer-core` + system Chrome at build for render tier only.
- Playwright smoke tests.

## Tasks

1. Vendor `skills/hallmark` + theme assets.
2. Author fixtures + generate lint JSON in `build`.
3. Lab shell (gallery, lint, themes, audit).
4. Unit tests + smoke + lockfile age audit.