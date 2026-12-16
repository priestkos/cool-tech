# Explainer Video Style Lab

Browse and play **real** [doorlessai/explainer-video](https://github.com/doorlessai/explainer-video) channel style demos (132 presets) inside the cool-tech monorepo. Scenes are deterministic functions of time `t`; the lab wraps the upstream `ExplainerStage` with search, transport, aspect toggle, and short WebM export.

## Run locally

```bash
cd apps/explainer-video-style-lab
bun install
bun run dev
```

Production build (Cloudflare Pages path):

```bash
bun run build -- --base=/apps/explainer-video-style-lab/
bun run preview -- --base=/apps/explainer-video-style-lab/
```

## Scripts

| Script | Purpose |
| --- | --- |
| `bun test src/lib` | Unit tests (catalog, filter, playback state) |
| `bun run typecheck` | TypeScript |
| `bun run smoke` | Playwright smoke (dev server) |
| `bun run smoke:prod` | Verify built assets + demo HTML under base path |
| `bun run capture:docs` | Software-GPU screenshots/video under `docs/` |
| `bun run audit:lockfile` | 72h package age audit → `lockfile-age-audit.json` |

## Styles

All **132** vendored demos from commit `c07f287` are included. If a style fails to load in your browser, check the devtools console for that demo page path under `public/vendor/explainer-video/demos/`.

## Upstream

See [UPSTREAM.md](./UPSTREAM.md) for vendored paths, license, and pruning notes.