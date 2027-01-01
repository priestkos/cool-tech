# kvt Terminal Lab — plan

## Goal

Static Cloudflare Pages demo showcasing real **@kovalang/kvt-headless@6.0.1** (WASM terminal core) with ANSI playback, xterm throughput comparison, and an escape-sequence inspector.

## MVP

- Vite + React + shadcn minimal UI, `base: './'`.
- Canvas render of kvt `buffer.active` for display.
- Bundled synthetic ANSI recordings + playback controls.
- Side-by-side in-browser benchmark vs `@xterm/headless@5.5.0`.
- Inspector: unescape `\x1b` / `\e` input, list parsed sequences, buffer text + cursor.
- `UPSTREAM.md`, `lockfile-age-audit.json`, Playwright smoke capture.

## Out of scope

- Vendoring kvt sources (npm WASM bundle only), server runtime, deploy/merge in this PR.