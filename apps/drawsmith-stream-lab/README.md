# Drawsmith Stream Lab

Offline demo of [@drawsmith/react](https://www.npmjs.com/package/@drawsmith/react) **0.4.3**: simulated LLM reply streaming, progressive diagram rendering, format fixtures, live editor, and SVG export.

Upstream: [MohOulabi/drawsmith](https://github.com/MohOulabi/drawsmith) (MIT). See [UPSTREAM.md](./UPSTREAM.md).

## Run

```bash
cd apps/drawsmith-stream-lab
bun install
bun run dev
```

```bash
bun run typecheck
bun test
bun run build
bun run audit:lockfile
bun run smoke
```

## MVP

- **Streaming playground** — token replay with play / pause / step / speed
- **Formats** — Mermaid (flowchart, sequence, class), PlantUML sequence, draw.io mxfile
- **Live editor** — paste Mermaid; partial input uses Drawsmith error/empty states
- **Options** — `colors`, `settle`, `defaultLayout`; SVG download via `renderDiagram`
- **Layout** — side-by-side stream text and diagram; responsive at ~1440×900 and ~390×844