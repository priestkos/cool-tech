# Flint Chart Semantic Lab

Static demo of [Microsoft flint-chart](https://github.com/microsoft/flint-chart) (`flint-chart@1.2.2`, MIT). Edit a semantic Flint spec on the left, validate with the real compiler, and preview the same input as Vega-Lite, ECharts, and Chart.js side by side — fully offline.

Buzz: [X post](https://x.com/tranngocthuycom/status/2136998094478701005).

## Run

```bash
cd apps/flint-chart-lab
bun install
bun run dev
```

Build for Cloudflare Pages (relative asset paths via `base: './'`):

```bash
bun run build
bun run preview
```

## Features

- Live JSON editor with `flint-chart/validate` parsing
- Three renderer panels (`flint-chart/react/vegalite`, `/echarts`, `/chartjs`)
- Inspector for compiled target JSON (`assembleVegaLite`, `assembleECharts`, `assembleChartjs`)
- Four bundled datasets: time series, categorical bars, scatter, stacked series
- Offline agent bar (scripted theme/chart-type/title edits)
- Spec diff vs baseline and JSON/PNG export

## Pins & audit

Direct dependency `flint-chart` is pinned to **1.2.2** (published 2026-12-16). Lockfile age gate cutoff: **2026-12-25T04:15:00Z**. Run `bun run audit:lockfile` to refresh `lockfile-age-audit.json` and verify `bun audit` is clean.

See [UPSTREAM.md](./UPSTREAM.md) for upstream coordinates and patches.