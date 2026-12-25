# FireyJS upstream pin

- **Repository:** https://github.com/maxliebscher/FireyJS
- **Version:** 0.2.0
- **Commit:** `93a4c301167d8f60d8373032b76059d18e4183ad`
- **Committed (UTC):** 2026-12-21T18:07:45Z
- **Committed (IST):** 2026-12-21 23:37:45 IST
- **License:** MIT (`LICENSE` in this app folder)
- **Build verification (UTC):** 2026-12-25 — commit age ≥72 hours; no newer upstream commits used.

## Dependencies (exact pins)

| Package | Version | Published (UTC) | Role |
| --- | --- | --- | --- |
| `three` | `0.187.0` | 2026-10-30T08:09:24.504Z | Runtime (npm, not vendored) |
| `vite` | `8.4.5` | 2026-12-21T08:26:27.367Z | Dev build |
| `playwright` | `1.66.1` | 2026-12-17T23:43:04.519Z | Capture / scene audit |
| `pngjs` | `7.0.0` | (registry) | Capture helpers only |

All resolved packages in `bun.lock` are ≥72 hours old at build time; see `lockfile-age-audit.json`. `bun audit`: 0 advisories.

**three.js** is installed from npm and bundled by Vite. No three.js source is vendored; no `MathUtils.generateUUID` patch applies.

## Kept files (import graph + Fire Lab runtime)

- `index.html` (cool-tech title, credit block, `demo/credit.css`)
- `LICENSE`
- `demo/credit.css` (cool-tech credit styling only)
- `demo/`: `catalog.js`, `cavern.js`, `district.js`, `eruption.js`, `flight.js`, `horizon.js`, `icons.js`, `input.js`, `land.js`, `lens.js`, `main.js`, `pines.js`, `session.js`, `soundtrack.js`, `studio.js`, `study.js`, `ui.js`, `lab.css`, `panels.css`, `fire.svg`, `colours.webp`, `gallery.webp`, `gneiss.webp`, `iron.webp`, `loam.webp`, `range.webp`, `walnut.webp`
- `src/`: `acoustics.js`, `area.js`, `ash-field.js`, `ash-flow.js`, `batch.js`, `channel.js`, `charcoal.js`, `combustion.js`, `exhaust.js`, `fantasy.js`, `field.js`, `fire.js`, `fixtures.js`, `flame-field.js`, `hearths.js`, `hot-metal.js`, `lava-field.js`, `lava.js`, `math.js`, `metalwork.js`, `particles.js`, `presets.js`, `propulsion.js`, `shader.js`, `sound.js`, `spread.js`, `thermal.js`, `volume.js`, `wicks.js`, `workshop.js`, `charcoal.webp`, `steel.webp`

## Pruned (not shipped)

- `src/host.js`, `src/index.js`, `src/volcanic.js` (barrel / unused by lab)
- `promo/` (58 MiB trailer), `docs/` (upstream), `test/`, `tools/`, `examples/`
- Upstream `README.md`, `package.json`, `package-lock.json`, `vite.config.mjs`, `.gitignore`, `.gitattributes`

## Vendored patches

None. Upstream Fire Lab behavior is unchanged except:

- `index.html`: cool-tech meta/title, credit aside, `demo/credit.css` link, `og:image` → `demo/gallery.webp`
- App-level `package.json`, `vite.config.mjs`, `bunfig.toml`, capture scripts (not upstream)

CodeQL review: static `innerHTML` in `demo/ui.js` / `demo/main.js`; allowlisted `builders[preset]` in `src/fixtures.js` / `src/metalwork.js`; seeded `random()` in `src/math.js` for visuals only.

## Scene audit

Playwright visited all 32 catalog scenes with `?gl` and SwiftShader ANGLE; results in `docs/scene-audit.json`. All scenes rendered with mean canvas luma >12 and no failed requests.

## Captures

- Desktop: `docs/desktop-1440x900.png` (WebGL 2)
- Mobile: `docs/mobile-390x844.png` (WebGL 2)
- Walkthrough: `docs/walkthrough.webm` (WebGL 2, VP9 re-encode for size)