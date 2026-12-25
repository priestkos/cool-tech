# Upstream dependency: bobinejs

| Field | Value |
| --- | --- |
| Site | https://bobine.fyi |
| Repository | https://github.com/SanyamPunia/bobine |
| npm | `bobinejs@0.3.0` |
| Published (UTC) | `2026-12-09T22:19:30.637Z` |
| License | MIT — `THIRD_PARTY_LICENSES/bobinejs-LICENSE.txt` |

This lab imports `VideoPlayer`, `AudioPlayer`, and `bobinejs/hls` from npm. Player UI and behavior are upstream-only (no clean-room player).

Optional peer **hls.js@1.7.4** is pinned for the lazy HLS adapter.

## Build tooling (this refresh)

```bash
cd apps/bobine-media-lab && bun install && bun audit && bun run build && node scripts/audit-lockfile-age.mjs
```

See `lockfile-age-audit.json` for the `2026-12-22T11:29:00Z` publish-age gate and `bun audit` output.