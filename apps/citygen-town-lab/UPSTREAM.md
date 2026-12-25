# Upstream dependency: citygen

| Field | Value |
| --- | --- |
| Repository | https://github.com/hxtnv/citygen |
| npm | `citygen@0.1.1` |
| Published (UTC) | `2026-11-29T19:28:01.298Z` |
| License | MIT |

This lab consumes **citygen from the public npm registry** (not a vendored copy). Procedural meshes and types are imported from the package entry in app code and tests.

## Patches / hygiene

- **three.js** is `three@0.169.0` from npm (WebGL town preview). No vendored three; no UUID patch in this app.

## Build tooling (this refresh)

```bash
cd apps/citygen-town-lab && bun install && bun audit && bun run build && node scripts/audit-lockfile-age.mjs
```

See `lockfile-age-audit.json` for the `2026-12-22T11:29:00Z` publish-age gate and `bun audit` output.