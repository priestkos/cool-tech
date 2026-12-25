# Web Fetch Lab — upstream npm pins

| Package | Version | Notes |
| --- | --- | --- |
| `@ai-sdk/openai` | 4.0.143 | aligned with `ai` 7.x / `provider-utils` 5.0.98 |
| `@ai-sdk/tool-web-fetch` | 2.0.17 | Vercel AI SDK web-fetch tool |
| `ai` | 7.1.17 | peer of tool-web-fetch 2.x (eligible vs cutoff) |
| `@ai-sdk/provider-utils` | 5.0.98 | shared with tool-web-fetch 2.x |
| `vite` | 8.3.7 | `>= 8.3.7` floor (security) |

## Security overrides (transitive)

| Package | Pin | Reason |
| --- | --- | --- |
| `domutils` | 4.1.2 | GHSA-* domutils advisories via `linkedom` |
| `hono` | 4.13.28 | GHSA-fchq-xxfc-3c5m |
| `postcss-selector-parser` | 7.2.1 | GHSA-67xj-gfww-g738 |
| `semver` | 7.8.6 | GHSA-rfgr-cjwv-66j6 |

Lockfile age and `bun audit` evidence: `lockfile-age-audit.json` (cutoff `2026-12-22T11:29:00Z`).