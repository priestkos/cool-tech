# Upstream: gokayfem/glsl-studies

| Field | Value |
|--------|--------|
| Repository | https://github.com/gokayfem/glsl-studies |
| Commit | `1dd7db63d48a661fd8d94471dfb5574ec6803c52` |
| Committed | `2026-12-13T17:18:50Z` |
| License | MIT |

Verified ≥72h before vendoring (Dec 17, 2026 UTC). Not used: `532fec6`, `fbd8580`.

## Vendored paths (committed)

| Path | Purpose |
|------|---------|
| `vendor/glsl-studies/tools/renderer.js` | Upstream `StudyRenderer` (+ `export { StudyRenderer }` for ESM) |
| `vendor/glsl-studies/tools/renderer.d.ts` | Lab TypeScript surface (not upstream) |
| `vendor/glsl-studies/LICENSE` | MIT |
| `vendor/glsl-studies/THIRD_PARTY_NOTICES.md` | Third-party shader notices |
| `vendor/glsl-studies/credit.md` | Attribution index |
| `public/shaders/*.glsl` | 653 pre-assembled runnable fragments (`tools/studies.py` `animated` output at pin) |
| `src/generated/catalog.json` | Study titles, collections, kinds, defaults, shader paths |

## Not vendored in-tree (pruned)

- **775 upstream `.glsl` source modules** under collection trees — assembled only at `prebuild` into `public/shaders/` via ephemeral clone (`GLSL_UPSTREAM` / auto-clone in `scripts/generate-vendor-catalog.py`). The runtime app does not fetch or import these files.
- `previews/` JPG posters, animated preview WEBPs, `.github/`, upstream Python/HTML gallery tooling, `VENDOR_MANIFEST.json`.

## Lab integration

- `scripts/generate-vendor-catalog.py` runs upstream `catalog()`, `animated()`, and `defaults()` against the pin clone; refreshes `public/shaders/` and `src/generated/catalog.json`; syncs legal + `renderer.js` only.
- Runtime loads shaders from `public/shaders/` with `import.meta.env.BASE_URL`; renderer from `vendor/glsl-studies/tools/renderer.js`.

## Patches

| File | Change |
|------|--------|
| `tools/renderer.js` | Append `export { StudyRenderer };` for Vite ESM import (behavior unchanged) |