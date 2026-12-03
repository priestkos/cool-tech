# Directed Ocean Lab — plan

## Goal

Browser lab wrapping the real **directed-ocean** simulation (pinned git commit `d667daf`), with preset sea states, view links using upstream URL params, backend badge, and README-based notes.

## MVP (in scope)

- Vendored upstream at `vendor/directed-ocean/` (unmodified)
- Lab shell with iframe to real demo; presets apply upstream form controls only (no upstream patches)
- Links for `?backend=webgl2` and `?hide=` combinations
- Backend badge (WebGPU / WebGL2 / unavailable)
- Notes on cascades, buoyancy, foam from README
- Static Vite build; unit tests for preset URL helpers

## Out of scope

- Forking or reimplementing the FFT solver; npm publish of directed-ocean
- Automated GPU check suite in CI (manual / Playwright smoke optional)

## Stack

| Piece | Rationale |
|-------|-----------|
| Bun + Vite 8 + React 19 + TS | cool-tech lab standard |
| shadcn minimalist | Control chrome |
| Vendored `directed-ocean@d667daf` | Brief pin; zero-dep upstream |

## Tasks

1. Vendor upstream, `UPSTREAM.md`, tracking JSON
2. Vite vendor static plugin + lab shell
3. Presets + view links + badge
4. Tests, lockfile audit, docs screenshot/video