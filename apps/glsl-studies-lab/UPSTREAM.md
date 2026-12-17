# Upstream: gokayfem/glsl-studies

| Field | Value |
|--------|--------|
| Repository | https://github.com/gokayfem/glsl-studies |
| Commit | `1dd7db63d48a661fd8d94471dfb5574ec6803c52` |
| Committed | `2026-12-13T17:18:50Z` |
| License | MIT |

Verified ≥72h before vendoring (Dec 17, 2026 UTC). Not used: `532fec6`, `fbd8580`.

## Vendored paths

| Path | Purpose |
|------|---------|
| `vendor/glsl-studies/tools/renderer.js` | Upstream `StudyRenderer` (+ `export { StudyRenderer }` for ESM) |
| `vendor/glsl-studies/tools/renderer.d.ts` | Lab TypeScript surface (not upstream) |
| `vendor/glsl-studies/LICENSE` | MIT |
| `vendor/glsl-studies/THIRD_PARTY_NOTICES.md` | Third-party shader notices |
| `vendor/glsl-studies/credit.md` | Attribution index |
| `vendor/glsl-studies/**` | 775 `.glsl` files required for gallery studies (hosted layers, volumes/interfaces/sculpt assemblies, `common/`) |
| `public/shaders/*.glsl` | 653 pre-assembled runnable fragments (`tools/studies.py` `animated` output) |
| `src/generated/catalog.json` | Study titles, collections, kinds, defaults, shader paths |

## Pruned (not vendored)

- `previews/` JPG posters (~190MB), animated preview WEBPs, `.github/`, Python tooling (`tools/studies.py`, `tools/webgl.py`, `tools/gallery.*`), review notes, collections with zero gallery entries, unused `.glsl` outside the 775-file dependency closure.

## Lab integration

- `scripts/generate-vendor-catalog.py` runs upstream `catalog()`, `animated()`, and `defaults()` against a full clone at `GLSL_UPSTREAM` (default `/tmp/glsl-studies-upstream` at pin) so assembly matches upstream.
- Runtime fetches shaders with `import.meta.env.BASE_URL`; no network calls.

## Patches

| File | Change |
|------|--------|
| `tools/renderer.js` | Append `export { StudyRenderer };` for Vite ESM import (behavior unchanged) |