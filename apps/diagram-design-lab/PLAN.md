# diagram-design Lab — plan

## Goal

Static Vite lab around the real Diagram Design skill (cathrynlavery/diagram-design @ `8a6398c954b61fd98e0a7cfbd4f384ec10e1b7d6`): gallery of upstream HTML+SVG templates, live brand-token re-theming, mock describe-it routing, export, and geometry verify via upstream Python in tests/build.

## MVP (in)

- Filterable gallery of 54 `example-<type>.html` fixtures from vendored `assets/`.
- Brand-token panel driving Diagram Design CSS variables (`--color-paper`, `--color-accent`, font stacks).
- Mock describe box (keyword → type + fixture), labeled mock mode.
- SVG / HTML / PNG export (PNG client-side).
- `verify_geometry.py` in `bun test` + build-time JSON; UI notes browser cannot run Python verify.

## Out

- LLM / API calls, runtime network (system fonts in iframe; no Google Fonts).
- Reimplementing diagram renderer or clean-room templates.

## Stack

- Bun + Vite + React + shadcn minimalist (`base-mira`).
- Playwright smoke @ 1440×900 and 390×844.

## Tasks

1. Vendor skill `assets/`, `references/style-guide.md`, `scripts/verify_geometry.py` @ pin.
2. Sync assets to `public/` + manifest + verify cache at build.
3. Lab UI (gallery, tokens, mock, export, verify readout).
4. Unit tests + smoke + lockfile audit + docs screenshot/video.