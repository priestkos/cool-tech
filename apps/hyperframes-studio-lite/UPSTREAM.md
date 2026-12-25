# HyperFrames upstream pin

| Field | Value |
| --- | --- |
| Repository | https://github.com/heygen-com/hyperframes |
| License | Apache-2.0 (`node_modules/hyperframes/LICENSE` and `@hyperframes/*/LICENSE`) |

## npm packages (exact pins, ≥72h before `2026-12-22T11:29:00Z`)

| Package | Version | Published (UTC) |
| --- | --- | --- |
| `hyperframes` (CLI) | `0.10.61` | `2026-12-22T11:20:02.041Z` |
| `@hyperframes/player` | `0.10.61` | `2026-12-22T11:08:41.617Z` |
| `@hyperframes/core` | `0.10.61` | (lockfile; same release train) |
| `@hyperframes/engine` | `0.10.61` | (lockfile) |
| `@hyperframes/lint` | `0.10.61` | (lockfile) |
| `@hyperframes/parsers` | `0.10.61` | (lockfile) |
| `@hyperframes/producer` | `0.10.61` | (lockfile) |
| `@hyperframes/studio` | `0.10.61` | (lockfile) |
| `@hyperframes/studio-server` | `0.10.61` | (lockfile) |

**Not used:** `0.10.67`–`0.10.71` (published within 72h of refresh).

Previous pin in this demo: `0.8.186`.

## Integration model

This lab consumes HyperFrames from **npm only** (no vendored upstream source tree). The Bun API server spawns `hyperframes render`; the React client previews compositions with `<hyperframes-player>` and `srcdoc`.

GSAP `3.15.0` is served locally at `/vendor/gsap.min.js` for offline preview/render consistency.

## Security dependency overrides (≥72h)

| Advisory | Package | Pin |
| --- | --- | --- |
| GHSA-42h4-gpjh-8xhf | `domutils` | `4.1.2` |
| GHSA-fchq-xxfc-3c5m | `hono` | `4.13.28` |
| GHSA-67xj-gfww-g738 | `postcss-selector-parser` | `7.2.1` |
| GHSA-rfgr-cjwv-66j6 | `semver` | `7.8.6` (lockfile resolves transitive 6.x to patched ranges) |

`vite` `8.4.5` (floor `>= 8.3.7`).

See `lockfile-age-audit.json` for full transitive publish-time audit and `bun audit` output.

## CodeQL pre-audit

Demo TypeScript under `src/` and `server/` only — no vendored HyperFrames source. Checklist notes:

- Composition HTML stays in textarea / `srcdoc`; no `innerHTML` assignment.
- API errors return plain strings, not `err.stack`.
- Host/origin guard uses `URL` parsing with localhost allowlist (`server/index.ts`).
- `composition.ts` uses fixed regex sources only (no user-built `RegExp`).
- Lab token uses `crypto.randomUUID()`.