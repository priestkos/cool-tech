# Third-party licenses

## OpenVector (MIT)

Copyright Microck / OpenVector contributors. Source: git tag `v0.1.6` commit `6c8bd169ea8f0fc247518f56fc9bc0c02261abe2`. Browser editor built with `web/build-browser.py`.

## @bjorn3/browser_wasi_shim (MIT OR Apache-2.0)

Bundled into the official OpenVector `/app/` editor build (`0.4.2` at tag lockfile).

## WASI SDK 25 & Rust std notices

Shipped inside the official editor `public/app/` release tree (`wasi-licenses/`, `rust-licenses.txt` copied by upstream `bundle.mjs` under licenses in full dist; engine wasm includes linked notices).

## npm openvector@0.1.6 (MIT)

Node-API bindings used **only** in Bun tests, not in the Vite browser bundle.

## @visioncortex/vtracer@1.0.0-alpha.4 (MIT OR Apache-2.0)

Stored baseline SVG generation (`scripts/write-baselines.mjs`) and Bun tests — not the OpenVector engine.

## imagetracerjs@1.2.6 (Unlicense)

Optional in-browser baseline tracer in the React shell.

## React, Vite, shadcn, Tailwind

See dependency licenses in `bun.lock` / npm registry entries for the lab shell pins listed in `README.md`.