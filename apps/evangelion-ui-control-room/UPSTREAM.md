# Evangelion UI upstream

## Source

- Site: https://www.ff.bio/ui/evangelion (MIT)
- Registry bundle: https://www.ff.bio/r/eva-all.json
- Snapshot SHA-256 (`eva-all`): `ecdfbcb79d5b4b7a3612b2dd238161946a78f6507fa3b518c603914f91a31a36`
- Age evidence: https://github.com/1kbgz/spaday-evangelion `registry-lock.json` @ `cad96b820d48c0192f1bd20af5a51cef0cc6f15f` (2026-12-11)

Vendoring is performed by `scripts/vendor-evangelion-registry.mjs`, which verifies every downloaded `https://www.ff.bio/r/<name>.json` against `scripts/registry-hashes.json` before writing files.

## Vendored layout

- `vendor/evangelion/components/evangelion/**` — **32 kept files** (see `vendor-manifest.json`).
- **Excluded at vendoring:** `eva-post` (optional WebGPU post-processing; age not proven).

### Pruned after install (not used by this dashboard)

The registry closure included blocks the demo does not import. These were removed from the tree so CodeQL does not scan dead code:

- `flow.tsx`, `styles/evangelion-flow.css` (`@xyflow/react` flow graph)
- `connectors.tsx`, `styles/evangelion-connectors.css`
- `hex-field.tsx`, `styles/evangelion-hex-field.css`
- `system-map.tsx`, `styles/evangelion-system-map.css`
- `area-chart.tsx`, `bar-chart.tsx`, `line-chart.tsx`, `styles/evangelion-area-chart.css`, `styles/evangelion-charts.css`

`@xyflow/react` was removed from `package.json` after pruning `flow.tsx`.

## Demo adaptations (not in upstream tarball)

| File | Change |
|------|--------|
| `components/evangelion/fonts.ts` + `fonts.css` | Replaced `next/font/google` with bundled `@fontsource` + Geist packages |
| `components/evangelion/shell.tsx` | Default `postProcessing={false}`; no `EvaPostLayer` shipped |
| `node_modules/three` (`three.core.js`, `MathUtils.js`) | Post-install patch: `generateUUID` uses `crypto.getRandomValues` |

## npm dependencies (pinned, ≥72h before 2026-12-17)

| Package | Version | Notes |
|---------|---------|--------|
| `@ui-sdk/core` / `@ui-sdk/react` | `0.1.0-beta.25` | Newest eligible release (2026-12-10); build, unit tests, and vendored `EvaMeter` / `EvaEmergency` / dialog primitives verified on beta.25 |
| `three` | `0.187.0` | Topo map; patched UUID |
| `vite` | `8.4.2` | ≥8.3.7 security floor; eligible on Dec 17 morning |

`bun audit`: clean (recorded in `lockfile-age-audit.json`).