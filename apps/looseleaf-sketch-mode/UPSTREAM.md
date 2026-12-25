# Looseleaf Sketch Mode — upstream vendoring

| Item | Value |
| --- | --- |
| Repository | https://github.com/kevintngo/looseleaf |
| Pin | `4bdb647940e2fefb3cebb394f3bad25c766a27d2` |
| Commit time | 2026-11-01 10:25:53 -0800 |
| License | MIT (`THIRD_PARTY_LICENSES/looseleaf-LICENSE.txt`) |

## Vendored surface (import graph only)

Files under `src/looseleaf/` come from the pinned registry install (`scripts/vendor-looseleaf.sh`), then `scripts/prune-looseleaf-import-graph.mjs` removes modules not reachable from app entries (`shell/main.tsx`, `plain-main.tsx`, `sketch-main.tsx`).

Kept components: button, tabs, switch, slider, card, dialog, form, input, label, textarea, badge, sonner, paper, tape, icon, ink stack, and transitive ink/paper/art modules required by those UI files.

Pruned on refresh (unreachable from demo entries): ink recipes such as `draw-on-ink`, `margin-bracket-ink`, `mascot-draw`, and `lib/ink/paper/index.ts`.

## Security overrides (transitive)

| Package | Pin |
| --- | --- |
| `hono` | 4.13.28 |
| `postcss-selector-parser` | 7.2.1 |
| `semver` | 7.8.6 / `@babel/core` → 6.3.2 |
| `vite` | 8.3.7 (`>= 8.3.7`) |

Lockfile age and `bun audit`: `lockfile-age-audit.json` (cutoff `2026-12-22T11:29:00Z`).