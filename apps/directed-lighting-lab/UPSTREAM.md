# Upstream: directed-lighting

| Field | Value |
|-------|--------|
| Repository | https://github.com/directed-games/directed-lighting |
| Commit | `5016ea0698ddf2e60eac4879115348f8a0d270cf` |
| Committed (UTC) | 2026-12-20T19:59:38Z |
| License | MIT |
| Vendored path | `vendor/directed-lighting/` |

Sai approved integration on 2026-12-03 (source: X post https://x.com/jgrebski/status/2127539192783581379).

Import-graph vendoring: `scripts/sync-vendor.mjs` copies upstream then `scripts/trace-import-graph.mjs` prunes modules not reachable from this lab’s `src/` imports of `directed-lighting`.

This lab is an independent demo; it is not affiliated with directed-games.