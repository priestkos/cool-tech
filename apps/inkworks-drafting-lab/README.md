# Inkworks Drafting Lab

Local, offline lab around the **real** [Inkworks](https://github.com/Moh4696/inkworks-skill) kit (MIT) by exploraX. The upstream mechanism runtime lives under `upstream/inkworks-kit/` exactly as pinned; this app hosts it inside a Bun + Vite + React + shadcn shell with a phase “balloon” panel and mirrored playback controls.

> Independent demo — not affiliated with exploraX or the upstream project.

## Goal

1. Host the real kit (`engine`, `pump`, `starter`) in sheet or figure layout via `?m=` and `?layout=`.
2. Mirror pause/step, speed divisors, throttle, orbit, and follow-cylinder where `window.__sheet` allows; cycle chart scrubbing stays in the kit UI.
3. Explain the active phase using real `phases` metadata, firing offsets, and title block data.

## Commands

```bash
cd apps/inkworks-drafting-lab
bun install          # requires bunfig.toml 72h minimumReleaseAge
bun run dev          # http://localhost:5173
bun run typecheck
bun test
bun run build
bun run preview
bun run smoke        # Playwright desktop + mobile, zero external requests
bun run fetch-upstream   # re-download pin 8769b7d… if needed
```

## Architecture

| Piece | Role |
| --- | --- |
| `upstream/inkworks-kit/` | Unmodified kit JS/CSS/HTML from commit `8769b7d4191088a94448294d7bd28ae84d34906c` |
| `upstream/PIN.md` + hash tests | SHA-256 verification of every committed kit file |
| `vite.config.ts` `inkworks-kit` plugin | Serves the kit at `/inkworks-kit/`; rewrites fonts to `@fontsource/*` and `three` to npm `0.169.0` **at serve time only** (on-disk `index.html` unchanged) |
| React shell | iframe host + shadcn side panel driven by `window.__sheet` |

Vendored `vendor/three` from upstream is **not** in git; `three@0.169.0` is installed from npm and mapped through the plugin.

## Upstream pin

- Repo: https://github.com/Moh4696/inkworks-skill  
- Commit: `8769b7d4191088a94448294d7bd28ae84d34906c` (Inkworks 1.1.0, committer `2026-11-25T13:53:29Z`)  
- See `upstream/PIN.md` and `scripts/fetch-upstream.ts`  
- Launch post: https://x.com/exploraX_/status/2125594425560863113  

## Dependency ages (72h rule)

Exact versions in `package.json`; sample publish times (UTC):

| Package | Version | Published |
| --- | --- | --- |
| `react` | 19.3.1 | 2026-11-26 |
| `vite` | 8.3.5 | 2026-11-26 |
| `three` | 0.169.0 | 2024-09-26 |
| `@fontsource/geist` | 5.2.8 | 2025-09-17 |

`bun.lock` is committed; `[install] minimumReleaseAge = 259200` in `bunfig.toml`.

## Production build size (2026-11-28)

- JS: **330 kB** (gzip **105 kB**) — `dist/assets/index-*.js`
- CSS: **45 kB** (gzip **8 kB**)

## Licenses

See `THIRD_PARTY_LICENSES.md` (Inkworks MIT, three.js MIT).

## Controls note

Some UI (phase list, callout layer toggles, detailed gauge) exists only inside the kit DOM inside the iframe; mirrored controls use `__sheet` and, where needed, safe clicks on kit elements (`#slowSeg`, `#drive`, `.tog[data-layer="orbit"]`).