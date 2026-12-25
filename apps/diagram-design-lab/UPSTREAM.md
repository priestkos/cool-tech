# Upstream: Diagram Design

| Field | Value |
|-------|--------|
| Repository | https://github.com/cathrynlavery/diagram-design |
| Site | https://diagramdesign.dev |
| Commit | `70eafe3b5ab4637a3a6fb6a18b5dc1d4f961c3bc` |
| Committed (UTC) | 2026-12-22T04:30:01Z |
| Plugin version | 2.6.279 |
| License | MIT |
| Vendored path | `vendor/diagram-design/skills/diagram-design/` |

Sai approved this on Dec 6, 2026, 6:19 PM IST ("Build both"). Source post: https://x.com/CrisyjTips/status/2129053276146421954

MIT license text is preserved in `vendor/diagram-design/LICENSE`.

**Reachable vendored files only** (build + runtime graph):

| Surface | Role |
|---------|------|
| `assets/example-*.html`, `assets/template*.html` | Copied to `public/diagram-design/assets` by `scripts/sync-public-assets.mjs`; loaded in the gallery via `manifest.json` |
| `references/type-*.md` | Type slug list for `scripts/generate-manifest.mjs` (`TYPE_SLUGS`) |
| `scripts/verify_geometry.py` | Build-time geometry check in `scripts/generate-verify-cache.mjs` / tests |

Omitted: `SKILL.md`, non-`type-` reference docs (including presets), `assets/index.html` / `assets/icons.html`, and every other upstream `scripts/*.py`.