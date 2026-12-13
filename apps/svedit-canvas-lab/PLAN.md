# Svedit Canvas Lab — plan

## Goal

Static Vite + React 19 lab using real `@svedit/react@0.16.0` / `@svedit/core@0.16.0`: in-place canvas editing, live JSON pane, custom blocks, undo/redo, presets, responsive layout.

## MVP (in)

- Schema + custom node components (heading, paragraph, figure, callout).
- `<Svedit>` session with undo/redo commands, toolbar buttons, and keyboard shortcuts.
- JSON pane synced from `session.doc`; valid edits apply via `validate_document` + `session.doc`.
- Two document presets; bundled figure asset only (no CDN).
- Unit tests (presets, JSON apply, session commands); smoke + docs capture at 1440×900 and 390×844.
- `UPSTREAM.md`, `lockfile-age-audit.json`, `tracking/svedit-canvas-lab.json`; PR with screenshot + video.

## Out of scope

- `svedit` Svelte package, server runtime, external fonts/scripts, versions newer than pinned 0.16.0.

## Stack

Bun + Vite 8 + React 19 + Tailwind/shadcn chrome; Svedit 0.16.0 for editor core.