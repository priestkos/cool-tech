# diagram-design Lab

Static lab for [Diagram Design](https://diagramdesign.dev) (`8a6398c954b61fd98e0a7cfbd4f384ec10e1b7d6`): upstream HTML+SVG examples, token re-theming, mock describe-it routing, and export.

```bash
cd apps/diagram-design-lab
bun install
bun run dev
```

```bash
bun run typecheck
bun test
bun run build
bun run smoke
bun run audit:lockfile
```

Upstream MIT license in `vendor/diagram-design/LICENSE`. See `UPSTREAM.md`.