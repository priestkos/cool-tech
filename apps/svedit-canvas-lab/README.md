# Svedit Canvas Lab

Static canvas editor on [`@svedit/react@0.16.0`](https://svedit.dev/react) and `@svedit/core@0.16.0` (MIT). Custom blocks are page, heading, paragraph, figure, and callout, plus a strong mark. The JSON pane reads `session.doc`. Applying an edit runs `validate_document` against the lab schema before it replaces the document. The Svelte `svedit` package is not used. Pin details are in `UPSTREAM.md`.

## Run

```bash
cd apps/svedit-canvas-lab
bun install
bun run dev
```

Undo and redo are Svedit commands (`UndoCommand`, `RedoCommand`) on the lab keymap. The sample figure is `public/lab-figure.svg`, referenced as root-absolute `/lab-figure.svg` (`LAB_FIGURE_SRC`). `bun run dev` serves that file. On Pages the image request hits the site root, the same way other root-absolute public paths do. The page does not load a font or script CDN.

## Scripts

- `bun test` — presets, JSON apply, session commands
- `bun run typecheck`
- `bun run build`
- `bun run smoke`
- `bun run audit:lockfile`

The production build is a static site. There is no editor server.
