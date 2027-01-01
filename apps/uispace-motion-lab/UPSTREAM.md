# Upstream: uispace 0.4.0

| Item | Value |
| --- | --- |
| Repository | https://github.com/zernonia/uispace |
| Pin commit | `256bfc6b` (Release v0.4.0) |
| License | MIT |
| Docs | https://uispace.dev |

## npm packages (exact)

- `@uispace/core@0.4.0`
- `@uispace/react@0.4.0`
- `@uispace/theme@0.4.0`
- `@uispace/maps@0.4.0`
- `@uispace/web@0.4.0` (Web Component render helpers; npm name is `@uispace/web`, not `@uispace/wc`)
- `@ui-sdk/core@0.1.0-beta.24` (peer)
- `animejs@4.3.5`
- `world-atlas@2.0.2` (TopoJSON shapes only)

## Vendored registry adapters

Copied from `registry/generated/` at commit `256bfc6b` (no patches):

| React (`src/components/uispace/`) | Web (`src/components/uispace-web/`) |
| --- | --- |
| `dock.tsx` | `dock.ts` → `us-dock` |
| `number-ticker.tsx` | `number-ticker.ts` |
| `magnetic.tsx` | `magnetic.ts` |
| `progress-ring.tsx` | `progress-ring.ts` |
| `choropleth-map.tsx` | `choropleth-map.ts` |
| `globe-map.tsx` | `globe-map.ts` |

Only these twelve files are vendored; nothing else from the upstream monorepo is included.

## Local demo data

`src/data/maps-data.ts` uses a reduced subset of illustrative values inspired by upstream `apps/playground/src/animated/maps-data.ts` at the same commit (life expectancy sample, office markers/arcs).

## Patches

None applied to upstream packages or vendored adapters.