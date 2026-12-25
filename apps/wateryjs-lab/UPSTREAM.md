# WateryJS upstream vendoring

| Field | Value |
| --- | --- |
| Repository | https://github.com/maxliebscher/WateryJS |
| Commit | `3218d932d4525248f0940272cbab082c363b7e18` |
| Commit time (UTC) | `2026-12-21T03:10:14Z` |
| Commit time (IST) | 2026-12-21, 8:40 AM IST |
| Version | 0.8.4 (`v0.8.4` tag is an ancestor; no newer tag) |
| License | MIT — `LICENSE` at app root |

Age at lab build (2026-12-25): commit and all lockfile packages satisfy the 72-hour rule (see `lockfile-age-audit.json`).

## Dependency pins (exact)

| Package | Version | Published (UTC) |
| --- | --- | --- |
| three | 0.187.0 | 2026-10-30T08:09:24.504Z |
| vite | 8.4.5 | 2026-12-21T08:26:27.367Z |
| playwright | 1.66.1 | 2026-12-17T23:43:04.519Z |

Upstream shipped `vite@8.2.2` (critical advisory); this lab uses `vite@8.4.5` only.  
`three@0.188.0` is outside upstream peer range `>=0.185.1 <0.188`.

three.js is installed from npm and bundled by Vite — not vendored under `src/`. No UUID patch: `MathUtils.generateUUID` in 0.187.0 uses `crypto.getRandomValues()`.

## Kept (runtime import graph)

Verified by production Vite build and Playwright network audit (23 scene URLs, WebGL 2, Dec 2025 build).

- `index.html`, `examples/lab.html`
- `LICENSE`, `demo/land/LICENSE`, `demo/land/WeedsJS.txt`
- `demo/**` — full upstream demo tree at pin except unreachable assets (none under `demo/`)
- `demo/land/*.bin` — `plants`, `banks`, `reef`, `garden`, `lagoon`, `corals` (runtime `fetch` confirmed)
- `examples/*.js`, `examples/lab.html` (cove)
- `tools/swell.js`, `tools/connected.js`, `tools/connected-site.js`
- `src/**` — all 157 `.js` modules including `sound-dsp.js` (AudioWorklet)

Lab-only (not upstream): `package.json`, `vite.config.mjs`, `bunfig.toml`, `bun.lock`, `scripts/*`, `docs/*`, `PLAN.md`, `README.md`, `UPSTREAM.md`, `THIRD_PARTY_LICENSES.md`, `lockfile-age-audit.json`, `licenses/three-LICENSE.txt`, `#lab-credit` in `index.html`, `demo/dock.css` credit styles.

## Pruned (not committed)

- `promo/` (e.g. `WateryJS-Launch.mp4` ~24 MiB)
- `docs/` (upstream README media and API docs)
- `test/` (67 files)
- Other `tools/*` except `swell.js`, `connected.js`, `connected-site.js`
- `src/optics.md`, `src/reach.md`, `src/waves.md`
- Upstream `README.md`, `WATERY.mjs`, root `package.json`, `package-lock.json`, upstream `vite.config.mjs`, `.gitignore`, `.github/`

## Patches on vendored code

| File | Change | Reason |
| --- | --- | --- |
| `demo/frost.js` | `Object.hasOwn(poses, view) && typeof poses[view] === 'function'` before calling `poses[view](t)` | CodeQL `js/unvalidated-dynamic-method-call` — `view` from URL |

No other upstream logic changes. `examples/lab.html` import map for dev `node_modules` left as upstream; production bundle does not rely on those paths.

## Verification notes

- Software WebGL 2 (SwiftShader via ANGLE): scenes need ~15–30 s before the loading label hides; captures use `?gl=1`.
- Forced software WebGPU on this VM stayed blank in pre-launch; not used for committed media.
- Cove scene: `examples/lab.html` second Vite entry preserved.