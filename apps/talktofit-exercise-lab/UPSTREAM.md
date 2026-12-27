# Upstream vendoring: talktofit-3d-exercises

| Field | Value |
| --- | --- |
| Repository | https://github.com/cihataykas/talktofit-3d-exercises |
| Release | `v2.0.0` |
| Commit | `f28f0b3bc43bdb826dd366a48aceba1b00261d20` |
| Published (UTC) | `2026-12-24T09:59:52Z` |
| License | MIT (`LICENSE` upstream) |

## What we keep

- `vendor/player/` — copied from `web/src/player/` (`asset.ts`, `index.ts`, `paint.ts`, `skin.ts`).
- `public/data/` — 24 curated exercises only: clips (male/female), shared rigs, equipment bins, skins, `catalog.json` (with `equipment` label per row).
- `vendor/licenses/gym3d-MIT.txt` — MIT license for gym machine meshes; copied beside each `gym-*.bin` as `*.LICENSE.txt` in `public/data/equipment/`.

Regenerate data with `bun run sync` (`scripts/sync-upstream.mjs` checks out the pin above).

## three.js

`three@0.188.0` is installed from npm and bundled by Vite. Post-install `scripts/patch-three-uuid.mjs` rewrites `generateUUID` in the built `three` bundles to use `crypto.getRandomValues()` instead of `Math.random()` (CodeQL `js/insecure-randomness`).

## CodeQL notes

No edits to vendored player sources beyond the monorepo copy at the pin. Demo UI uses `textContent` / DOM APIs only (no `innerHTML` from user input).