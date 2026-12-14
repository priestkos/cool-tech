# Upstream: Puppet Theater

| Field | Value |
| --- | --- |
| Repository | https://github.com/nqkane/puppet-theater |
| Commit | `40c74882514e303fcde21c5e065d6b142200fb45` |
| Committed | 2026-12-11T17:52:37Z |
| License | MIT (`vendor/puppet-theater/LICENSE`) |

## Vendored paths

Under `vendor/puppet-theater/skills/puppet-theater/assets/`:

- `lib/*` — kit (stage, puppet, paint, show runner, themes, places, sound)
- `vendor/three.module.js`, `three.core.js` — three.js **r187** (MIT, `THREE-LICENSE`)
- `vendor/fonts/*` — Fraunces (OFL-1.1, `OFL-Fraunces.txt`)
- `THIRD-PARTY-NOTICES` — upstream notices

Pruned: gallery JPEGs, unused example trees, `scripts/capture.mjs` (not used in this lab).

## Lab integration

- Vite aliases `three` → vendored module; React DOM controls wrap the real stage / `play()` runner.
- Puppet specs in `src/show/puppets.js` adapted from upstream examples at the pinned commit.