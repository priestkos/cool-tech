# Drawsmith Stream Lab — plan

## Goal

Static Vite lab around real **Drawsmith** npm `@drawsmith/*@0.4.3`: simulated LLM stream replay, format fixtures (Mermaid, PlantUML, draw.io), live editor, theme/layout options, and SVG export—with side-by-side stream text and progressive diagram render.

## MVP (in)

- Token replay (play / pause / step / speed) over chat-style fixtures; `Diagram` with `streaming`
- Format picker + live editor; invalid/partial uses upstream states (no crashes)
- Options: `colors`, `settle`, `defaultLayout`; SVG download via `renderDiagram`
- Desktop + mobile layout; unit tests, Playwright smoke, lockfile audit, docs media

## Out

- API keys, runtime network to third parties (except lockfile audit script at build/CI time)
- Clean-room parser/renderer; vendoring Drawsmith source

## Stack

- Bun + Vite 8.3.5 + React 19.3.1 + TS 6.0.3 + shadcn minimalist (`base-mira`)
- `@drawsmith/react` / `@drawsmith/core` / `@drawsmith/dom` @ **0.4.3** (pinned)

## Tasks

1. Scaffold, pins, `bunfig.toml`, Vite `optimizeDeps` for `@drawsmith/core`
2. Stream replay + fixtures + lab shell UI
3. Tests, smoke, audit script, `UPSTREAM.md` + tracking JSON
4. Screenshot + video under `docs/`, PR