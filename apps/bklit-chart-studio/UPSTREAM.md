# bklit-ui upstream vendoring

| Field | Value |
| --- | --- |
| Repository | https://github.com/bklit/bklit-ui |
| Commit | `2dbc18a08e57d273603d05591f86029f5e445078` |
| Commit time (UTC) | `2026-12-21T10:22:19Z` |
| License | MIT (chart components) |

Registry built with `npx shadcn@4.22.1 build registry.json --output /tmp/bklit-r` under `packages/ui` at the pinned commit, then `shadcn add` for `@bklit/area-chart`, `@bklit/candlestick-chart`, `@bklit/funnel-chart`, `@bklit/radar-chart` (see `scripts/apply-upstream-registry.mjs`).

## Kept (import graph)

Reachability traced from `src/main.tsx` / `src/App.tsx` through `src/components/chart-grid.tsx`; pruned with `scripts/prune-charts-import-graph.mjs`. **86** modules under `src/components/charts/` (including `chart-data-override.tsx` required by the four charts).

shadcn/ui primitives under `src/components/ui/` and app code outside `charts/` are demo scaffolding, not upstream chart registry.

## Pruned

Registry output may include chart types not used by this studio (bar, pie, sankey, etc.); those files are not committed after import-graph prune.

## Patches on vendored code

| File | Change | Reason |
| --- | --- | --- |
| `src/components/charts/chart-data-override.tsx` | Copied from upstream `packages/ui/src/charts/` when not emitted as a standalone registry file | Required by area/candlestick/funnel/radar charts |

`loading-sweep.tsx` uses deterministic jitter (no `Math.random()` in render).

## Verification

- `bun audit`: 0 advisories (see `lockfile-age-audit.json`).
- `bun run build`: largest `dist/` asset &lt; 25 MiB.