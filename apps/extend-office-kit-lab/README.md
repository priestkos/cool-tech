# Extend Office Kit Lab

Interactive demo of [Extend Office Kit](https://github.com/extend-hq/office-kit): Word, Excel, and PowerPoint parsing and viewing in the browser via pinned npm packages (`@extend-ai/pages`, `@extend-ai/slides`, `@extend-ai/react-docx`, `@extend-ai/react-xlsx`, `@extend-ai/react-pptx`). Files stay on your device.

## Run locally

```bash
cd apps/extend-office-kit-lab
bun install
bun run dev
```

## Build (matches cool-tech site)

```bash
bun run build
bun run build -- --base=/apps/extend-office-kit-lab/
```

Output: `dist/index.html` and hashed WASM/worker assets.

## Compliance

- Exact dependency pins and 72h minimum publish age: see `lockfile-age-audit.json` and `UPSTREAM.md`.
- `bun audit` must report zero advisories before release.

## Captures

Verification screenshots and walkthrough video live in `docs/` (also copied under `/opt/cursor/artifacts/` when captured via `bun run capture`).

## Links

- Upstream: https://github.com/extend-hq/office-kit
- Product: https://www.extend.ai/officekit
- Docs: https://docs.extend.ai/office-kit/overview
- Scout post: https://x.com/kushalbyatnal/status/2135424027992666562

Sai approved this demo on Dec 25, 2026 ("Build both").