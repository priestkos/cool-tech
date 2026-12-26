# Upstream: OpenPencil

| Field | Value |
| --- | --- |
| Repository | https://github.com/open-pencil/open-pencil |
| License | MIT |
| Pin | `@open-pencil/core@0.19.0-beta.2`, `@open-pencil/vue@0.19.0-beta.2` |
| npm published | 2026-12-20T15:21:15Z |
| Git tag | `v0.19.0-beta.2` (2026-12-21T13:37:30Z) |
| Source post | https://x.com/OpenPencilDev/status/2136060412714180760 |

## Integration

- Engine packages are consumed from npm (no vendored upstream tree in this app).
- Vite plugin: `openPencil()` from `@open-pencil/core/node/vite` serves CanvasKit WASM, fonts, and HTML engine assets at build time.
- **Not** using `0.19.0` (published 2026-12-24, inside the 72h pin window for this batch).

## Local patches

None.