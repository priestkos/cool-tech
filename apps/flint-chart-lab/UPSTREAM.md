# Upstream: flint-chart

| Field | Value |
| --- | --- |
| Project | [microsoft/flint-chart](https://github.com/microsoft/flint-chart) |
| Docs | https://microsoft.github.io/flint-chart/ |
| npm package | `flint-chart@1.2.2` |
| Published | 2026-12-16T19:40:12.591Z |
| License | MIT |

## Integration

This demo consumes the published npm package only. No upstream source is vendored under `apps/flint-chart-lab/`.

Renderers use backend-specific React entry points so Vite can split chunks:

- `flint-chart/react/vegalite`
- `flint-chart/react/echarts`
- `flint-chart/react/chartjs`

Validation and compilation use `flint-chart/validate` and top-level `assemble*` exports.

## Patches

None. No local modifications to `node_modules/flint-chart`.