# Third-party notices (index)

This lab bundles JavaScript and WebAssembly from the pinned `@extend-ai/*` packages. Full license texts live in those packages under `node_modules` at build time and in the production bundle.

- **MIT** — `@extend-ai/react-docx`, `@extend-ai/react-xlsx`, `@extend-ai/react-pptx`, React runtime.
- **MIT AND Apache-2.0 AND OFL-1.1** — `@extend-ai/pages`, `@extend-ai/slides` (Rust/WASM parsers and embedded OFL font data).
- **MIT** — `@dukelib/sheets-wasm` (transitive via `react-xlsx`), Copyright (c) 2026 Gus Eggert.

For PowerPoint viewer notices shipped upstream, see `node_modules/@extend-ai/react-pptx/THIRD_PARTY_NOTICES.md` (Apache POI geometry presets, TanStack Virtual, Preact in vanilla entry).

No upstream source was vendored into this app folder except the sample office files listed in `UPSTREAM.md`.