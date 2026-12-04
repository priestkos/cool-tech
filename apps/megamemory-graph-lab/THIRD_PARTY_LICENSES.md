# Third-party notices

This lab bundles vendored assets and npm dependencies. See `package.json` / `bun.lock` for exact versions.

## megamemory@1.6.2

- **License:** MIT
- **Copyright:** 0xk3vin
- **Source:** https://github.com/0xK3vin/MegaMemory (tag `v1.6.2`, commit `e0bb3c270d7fb4f6f280ae4685e0c538eb225d93`)
- **npm:** https://www.npmjs.com/package/megamemory/v/1.6.2

Explorer UI in `vendor/explorer/index.html` is derived from the upstream `web/index.html` in that release (d3 script source rewritten to local `vendor/d3/d3.min.js` only).

## @xenova/transformers@2.17.2

- **License:** Apache-2.0
- Pulled in by megamemory; used in-process for ONNX embeddings.

## Xenova/all-MiniLM-L6-v2 (vendored model)

- **License:** Apache-2.0
- **Revision:** `751bff37182d3f1213fa05d7196b954e230abad9`
- **Path:** `vendor/models/Xenova/all-MiniLM-L6-v2/`
- **Source:** https://huggingface.co/Xenova/all-MiniLM-L6-v2/tree/751bff37182d3f1213fa05d7196b954e230abad9

## libsql@0.5.29

- **License:** MIT (via megamemory dependency chain)
- SQLite native bindings used by megamemory `KnowledgeDB`.

## d3@7.9.0 (vendored min bundle)

- **License:** ISC
- **File:** `vendor/d3/d3.min.js` (sha256 `f2094bbf6141b359722c4fe454eb6c4b0f0e42cc10cc7af921fc158fceb86539`)

## Other bundled UI/runtime deps

React, Vite, Tailwind, shadcn/ui components, and other packages in `bun.lock` retain their respective licenses (MIT, ISC, Apache-2.0, etc.).