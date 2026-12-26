# OpenPencil Node Studio — plan

## Goal

Ship a single-user browser studio that exercises real `@open-pencil/core@0.19.0-beta.2` (CanvasKit, Taffy, scene graph, I/O) with presets, HTML import, variables, DESIGN.md preview, and offline layout suggestions.

## MVP (in scope)

- Vite + Vue shell using `@open-pencil/vue` canvas and layer/position/layout primitives
- Four built-in presets; local `.fig` import/export via core FIG adapters
- HTML/CSS snippet presets converted through `readHTMLDocument`
- Variables panel + live DESIGN.md export from `designToTokens`
- Undo/redo wired to editor history
- Deterministic layout planner mutations with undo
- Lockfile age audit, unit/smoke tests, headless GPU verification

## Out of scope

- Server APIs, real AI keys, collab, full Figma parity

## Stack

- Bun, Vite 8.3.7, Vue 3.5.36, `@open-pencil/core` + `@open-pencil/vue` at `0.19.0-beta.2`