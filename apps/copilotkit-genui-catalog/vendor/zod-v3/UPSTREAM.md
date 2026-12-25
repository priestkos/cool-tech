# Upstream: Zod (v3 runtime vendored)

| Field | Value |
|-------|--------|
| Package | [zod](https://www.npmjs.com/package/zod) |
| Version | **3.25.76** |
| License | MIT (see `LICENSE`, `THIRD_PARTY_LICENSES/zod-v3-LICENSE.txt`) |

Only the published **v3** ESM/CJS entry (`index.js`) and its `v3/**` runtime files are kept. Tests, `src/`, and `v4/**` trees are removed so CodeQL does not scan upstream test fixtures.