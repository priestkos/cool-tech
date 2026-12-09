# Upstream: Diagram Design

| Field | Value |
|-------|--------|
| Repository | https://github.com/cathrynlavery/diagram-design |
| Site | https://diagramdesign.dev |
| Commit | `8a6398c954b61fd98e0a7cfbd4f384ec10e1b7d6` |
| Committed (UTC) | 2026-12-01T23:45:53Z |
| Plugin version | 2.6.192 |
| License | MIT |
| Vendored path | `vendor/diagram-design/skills/diagram-design/` |

Sai approved this on Dec 6, 2026, 6:19 PM IST ("Build both"). Source post: https://x.com/CrisyjTips/status/2129053276146421954

MIT license text is preserved in `vendor/diagram-design/LICENSE`.

Vendored surfaces: `assets/` (templates + examples), `references/` (including `style-guide.md` tokens), `scripts/verify_geometry.py`, and `SKILL.md` for provenance. Marketing assets under `docs/` are not vendored.

Omitted from this copy (not used by the static lab; upstream paths under `skills/diagram-design/scripts/`):

- `mermaid_extract.py` — import/Mermaid digest helper; demo does not run extractors.
- `plantuml_extract.py` — import/PlantUML digest helper; demo does not run extractors.

Other upstream `scripts/*.py` files may still appear in `vendor/` from the full skill tree; only `verify_geometry.py` is required for the lab build and tests.