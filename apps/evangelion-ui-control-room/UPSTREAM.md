# Evangelion UI upstream

## Source

- Site: https://www.ff.bio/ui/evangelion (MIT)
- Registry bundle: https://www.ff.bio/r/eva-all.json
- Snapshot SHA-256 (`eva-all`): `ecdfbcb79d5b4b7a3612b2dd238161946a78f6507fa3b518c603914f91a31a36`
- Age evidence: https://github.com/1kbgz/spaday-evangelion `registry-lock.json` @ `cad96b820d48c0192f1bd20af5a51cef0cc6f15f` (2026-12-11)

Vendoring is performed by `scripts/vendor-evangelion-registry.mjs`, which verifies every downloaded `https://www.ff.bio/r/<name>.json` against `scripts/registry-hashes.json` before writing files.

## Vendored layout

- `vendor/evangelion/components/evangelion/**` — 44 files from 26 registry items (see `vendor-manifest.json`).
- **Excluded:** `eva-post` (optional WebGPU post-processing; age not proven).

## Demo adaptations (not in upstream tarball)

| File | Change |
|------|--------|
| `components/evangelion/fonts.ts` + `fonts.css` | Replaced `next/font/google` with bundled `@fontsource` + Geist packages |
| `components/evangelion/shell.tsx` | Default `postProcessing={false}`; no `EvaPostLayer` shipped |
| `node_modules/three` (`three.core.js`, `MathUtils.js`) | Post-install patch: `generateUUID` uses `crypto.getRandomValues` |

## npm dependencies (pinned, ≥72h before 2026-12-17)

| Package | Version | Notes |
|---------|---------|--------|
| `@ui-sdk/core` / `@ui-sdk/react` | `0.1.0-beta.24` | Registry pin; beta.25 not required for this demo |
| `@xyflow/react` | `13.1.0` | For `EvaFlow` registry component (available if extended) |
| `three` | `0.187.0` | Topo map; patched UUID |
| `vite` | `8.4.2` | ≥8.3.7 security floor; eligible on Dec 17 morning |

`bun audit`: clean (recorded in `lockfile-age-audit.json`).