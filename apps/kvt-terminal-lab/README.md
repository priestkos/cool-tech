# kvt Terminal Lab

Offline static demo for [**kvt**](https://github.com/kovalang-org/kvt) (`@kovalang/kvt-headless@6.0.1`): play bundled ANSI recordings through the real WASM emulator, benchmark the same payload against `@xterm/headless`, and inspect pasted escape sequences.

Upstream pin and license notices: `UPSTREAM.md`. Lockfile age and audit evidence: `lockfile-age-audit.json`.

## Run locally

```bash
cd apps/kvt-terminal-lab
bun install
bun run dev
```

## Scripts

- `bun run build` — production build to `dist/`
- `bun test` — unit tests
- `bun run audit:lockfile` — refresh `lockfile-age-audit.json` and verify 72h pins
- `bun run smoke` — build first, then headless Playwright check (used in PR verification)

```bash
bun run build && bun run smoke
```