# Upstream: Drawsmith

| Field | Value |
| --- | --- |
| Repository | https://github.com/MohOulabi/drawsmith |
| Release tag (npm) | **0.4.3** (2026-12-13) |
| Near commit (main @ capture) | `cacdb02ed263fee4ba66f24b1d800c2106168c55` |
| License | MIT |

## npm packages (pinned)

| Package | Version | Published (UTC) |
| --- | --- | --- |
| `@drawsmith/react` | 0.4.3 | 2026-12-13T00:10:20.183Z |
| `@drawsmith/core` | 0.4.3 | 2026-12-13T00:09:32.588Z |
| `@drawsmith/dom` | 0.4.3 | 2026-12-13T00:07:46.593Z |

Direct engine deps (from `@drawsmith/core`): `zod@4.6.7`, `elkjs@0.12.1`, `flatbush@4.7.0` — pinned in `package.json`.

React peer: `react@19.3.1` / `react-dom@19.3.1`.

## API notes (0.4.3)

- `<Diagram source={…} streaming />` — Mermaid (incl. fenced chat replies) streams progressively; holds back incomplete last line.
- PlantUML: `fromPlantUML` on streamed text (prose skipped); lab passes `doc` to `<Diagram />`.
- draw.io: `fromDrawio` on `<mxfile>…</mxfile>` extracted from streamed text; lab passes `doc`.
- Export: `renderDiagram` from `@drawsmith/core/render`.
- Vite dev: exclude `@drawsmith/core` from `optimizeDeps` (see upstream README).

## Docs consulted

- npm READMEs for `@drawsmith/react` and `@drawsmith/core` @ 0.4.3
- Type definitions: `DrawDiagramOptions.streaming`, `DiagramSceneOptions`, `ShowingOptions.colors`, `defaultLayout`