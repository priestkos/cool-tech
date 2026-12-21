# Upstream: Mazat

| Field | Value |
| --- | --- |
| Repository | https://github.com/maravillalabs/mazat |
| Commit | `235ef9f24057759fb42347df7ea4d60bb1aef7cd` |
| Committed (UTC) | `2026-12-18T22:37:26Z` |
| Tag | `studio-235ef9f24057` |
| License | MIT (`LICENSE` vendored) |
| Upstream version | `1.0.2` (`package.json`, `private: true`, no npm release) |

Upstream `main` as of lab build remained ahead at `3e302c4f6d75c6895d992b9645b46f5bff89cb81` (<72h old); pin unchanged.

## Dependency pins (lab vs upstream)

| Package | Upstream (lock) | Lab pin |
| --- | --- | --- |
| vite | 7.3.8 | **8.4.4** |
| three | 0.180.0 | **0.187.0** |
| @pixiv/three-vrm | 3.6.0 | **3.6.1** |
| lucide | 1.92.0 | **1.94.0** |
| fast-png, fflate, meshoptimizer, @fontsource/* | same majors | exact pins in `package.json` |

Removed from lab `package.json` (not in browser graph): `@modelcontextprotocol/sdk`, `zod`, `simple-icons`.

## Vendored paths (editor)

- `LICENSE`, `index.html`, `src/**` (editor, worker, integration panel + kit raw assets, locales, marks, CSS, `hairstyles.json`, `wardrobe.json`)
- `site/media/*-small.webp` hero posters (no full MP4s)
- `docs/media/marigold/Harvest.webp` (CSS mural preload)
- `public/library/` curated subset (see below)
- `vite.config.js`, `package.json`, `bunfig.toml`, `bun.lock`, scripts

## Pruned (not vendored)

- `public/library/stock/data/` (~845 MB) — never vendored; no `data-stock` third-party host
- `public/library/items/` (~157 MB) — stock download blobs; lab sets `index.json` `items: []`
- `site/**` except hero posters, `docs/**` except `Harvest.webp`, `tools/**`, `.agents/**`, `examples/`, desktop launchers, `package-lock.json`, marketing build (`site/prepare.mjs`, etc.)

## Curated library (committed)

Generated with `scripts/curate-library.mjs` (compose-trace from upstream tree at pin):

| Metric | Value |
| --- | --- |
| Files under `public/library/` | 175 |
| Size | ~42 MB |
| Templates traced | Lumi |
| New character | Yvette-Proto sculpt starters (Chibi / Sculpt / PS2) |
| Motions kept | `kawaii-idle-01`, `studio-243` |
| Extra wardrobe trace | `AllHair-230` + essential wear IDs for Lumi / starters |

Full upstream library: ~1.63 GB / 12k+ files. Live editor: https://mazat.maravilla.fun/studio/

## Lab patches to upstream sources

| File | Change |
| --- | --- |
| `src/hero.js` | Poster-only hero when MP4s omitted; default to image carousel |
| `src/templates.js` | Export only `lumi` template in slim lab |
| `src/editor.js` | New-character body list: Yvette-Proto only; lab chrome import |
| `src/lab.js`, `src/lab.css` | Cool-tech lab title + upstream links |
| `package.json` | Lab name/version; trimmed deps; Vite build |

No vendored `three` sources; `MathUtils.generateUUID` patch not required.

## Security / CodeQL notes

- Existing upstream `innerHTML` uses static templates; user strings use `textContent`.
- Import graph only — pruned unused upstream trees before commit.
- `bun audit`: 0 advisories; see `lockfile-age-audit.json`.

### Vendored CodeQL hardening (PR #263 alerts #126–#149)

| File | Change |
| --- | --- |
| `src/safe-keys.js` | **New** shared guards: `isSafeKey`, bounded index checks, `switch`/literal accessor fields, `Object.defineProperty` / `Reflect.deleteProperty` (no dynamic `obj[key]=`), `setMaterialMazatIndex`. |
| `src/fit.js` | Replace dynamic typed-array / component-count maps with `switch`; route `min`/`max`/`count` through `setAccessorProp`. |
| `src/chibi.js` | `setNodeTranslation` for scene graph writes. |
| `src/sculpt.js` | `setNodeTranslation` for bone offset writes. |
| `src/compose.js`, `src/pieces.js` | `setMeshPrimitives` for filtered primitive lists. |
| `src/ps2.js` | `setAccessorProp` for index `count` updates. |
| `src/mobile.js` | Accessor/image field writes, attribute remap, material normal deletion, mobile doc rebuild via safe helpers (no `Object.assign` on `doc`). |
| `src/catalog.js` | `cast` trimmed to Raya + Yvette-Proto (Lumi base + starter). |
| `src/controls.js` | Hair cast tiles only when rig exists in slim `lib.rigs`. |
| `src/style.css` | Mobile workspace: fixed-height preview stage so WebGL viewport frames full body. |
| `src/lab.css` | Lab badge: bottom-left pill, light surface + dark text; editor/mobile positions avoid header and controls. |
| `scripts/curate-library.mjs` | Physique + piece preview WebPs; rigs limited to Raya / Yvette-Proto. |