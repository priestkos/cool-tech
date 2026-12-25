# diagram-design Lab

Static lab for [Diagram Design](https://diagramdesign.dev) (`70eafe3b5ab4637a3a6fb6a18b5dc1d4f961c3bc`): upstream HTML+SVG examples, token re-theming, mock describe-it routing, and export.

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