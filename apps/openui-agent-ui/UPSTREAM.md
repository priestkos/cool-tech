# OpenUI Agent UI — upstream npm pins

| Package | Version | Notes |
| --- | --- | --- |
| `@openuidev/lang-core` | 1.4.0 | MIT; OpenUI 1.x lang runtime |
| `@openuidev/react-lang` | 1.4.0 | MIT; `Renderer` + streaming |
| `@openuidev/react-ui` | 0.20.7 | MIT; `openuiChatLibrary` |
| `@openuidev/cli` | 0.6.3 | dev; `openui generate` for `openui.spec.json` |

Official docs: [openui.com/docs](https://www.openui.com/docs/getting-started). Repo: [thesysdev/openui](https://github.com/thesysdev/openui).

## Security overrides (transitive)

| Package | Pin | Reason |
| --- | --- | --- |
| `hono` | 4.13.28 | GHSA-fchq-xxfc-3c5m (4.13.x line) |
| `parse5` | 8.1.1 | GHSA-wp8c-jm64-5g84; `hast-util-from-html` accepts parse5 8 |
| `postcss-selector-parser` | 7.2.1 | GHSA-67xj-gfww-g738 |
| `semver` | 7.8.6 | GHSA-rfgr-cjwv-66j6 |

Lockfile age and `bun audit` evidence: `lockfile-age-audit.json` (cutoff `2026-12-22T11:29:00Z`).