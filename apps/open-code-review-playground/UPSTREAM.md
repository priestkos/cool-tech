# Open Code Review Playground — upstream pins

| Package | Version | Notes |
| --- | --- | --- |
| `@alibaba-group/open-code-review` | 1.14.17 | OCR CLI + platform packages |
| `vite` | 8.3.7 | `>= 8.3.7` security floor |

## Security overrides (transitive)

| Package | Pin |
| --- | --- |
| `hono` | 4.13.28 |
| `postcss-selector-parser` | 7.2.1 |
| `semver` | 7.8.6 |
| `@babel/core` → `semver` | 6.3.2 |

Lockfile age and `bun audit` evidence: `lockfile-age-audit.json` (cutoff `2026-12-22T11:29:00Z`).