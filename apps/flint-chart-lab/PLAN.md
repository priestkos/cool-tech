# Flint Chart Semantic Lab — PLAN

**Goal:** Offline lab to edit a Flint `ChartAssemblyInput`, validate it, and render the same semantics to Vega-Lite, ECharts, and Chart.js via `flint-chart@1.2.2`.

Source: https://x.com/tranngocthuycom/status/2136998094478701005. Upstream: https://github.com/microsoft/flint-chart (MIT).

## Single-user MVP

1. JSON spec editor with live `validateChartInput` feedback.
2. Three synchronized chart panels using `flint-chart/react/*` entry points.
3. Compiled JSON inspector per target backend.
4. Four bundled sample scenarios (time series, categorical, scatter, stacked).
5. Offline “Ask the agent” bar with scripted spec edits and diff vs baseline.
6. Export Flint JSON, target JSON, and PNG from the active chart mount.

**Out of scope:** Live LLM calls, Plotly/Excel backends, server APIs, geo lazy bundles.

## Stack

- Vite + React + TypeScript + shadcn (mira/base) — repo standard.
- `flint-chart@1.2.2` npm package (not vendored).

## Deferred

- Linked charts, interaction presets gallery, URL-persisted editor state.