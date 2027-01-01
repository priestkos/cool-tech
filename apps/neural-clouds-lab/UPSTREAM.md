# Upstream: Neural Clouds

| Field | Value |
| --- | --- |
| Repository | https://github.com/kylemcdonald/neural-clouds |
| License | MIT (`vendor/neural-clouds/LICENSE`) |
| Pinned commit | `d330d018ed3868fb9322812081cdd9762f62ee29` (2026-12-27T23:32:45Z) |
| Volume assets | Release **v1.0.0** [`neural-clouds-assets.zip`](https://github.com/kylemcdonald/neural-clouds/releases/download/v1.0.0/neural-clouds-assets.zip) — flight subset copied to `public/volumes/` |

## Vendored import graph

Only these upstream files are kept (reachable from the lab build):

| Path | Role |
| --- | --- |
| `vendor/neural-clouds/site/flight.js` | Camera path, shots, lighting wipe `divider()` |
| `vendor/neural-clouds/site/quality.js` | Adaptive quality tiers |
| `vendor/neural-clouds/site/renderer.js` | WebGL2 loader + draw loop |
| `public/shaders/*.glsl` | Shaders fetched at runtime |
| `public/volumes/*.bin` | Volume grids (largest: `cloud.bin` ~18 MiB, under Pages 25 MiB cap) |

Pruned before commit: `offline/`, `tools/`, `test/`, `site/process/`, `site/compare/`, compare-only images, `slice.bin`, source listings, npm lock from upstream.

## Patches

1. **`renderer.js`** — resolve shader/volume URLs from `document.baseURI` via `assetUrl()` so fetches work when the bundle lives under `/assets/`.
2. **`renderer.js`** — disable `.bin.gz` volume fetches (`packed = false`); this lab ships uncompressed grids only.

No CodeQL-driven patches were required in kept files (no `innerHTML` bridges, no `Math.random` UUIDs, no dynamic method dispatch on user data).

## References

- Live upstream demo: https://kylemcdonald.github.io/neural-clouds/
- Launch post: https://x.com/kcimc/status/2137330981061488888