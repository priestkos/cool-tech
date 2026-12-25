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

Vendored surfaces (import-graph / build reachability only): `assets/` (templates + examples), `references/` (including `type-*.md` slugs for manifest generation and `style-guide.md` tokens), `scripts/verify_geometry.py` (build-time verify cache), and `SKILL.md` for provenance. Marketing assets under `docs/` are not vendored.

All other upstream `skills/diagram-design/scripts/*.py` files are omitted — the static lab does not import or spawn them.