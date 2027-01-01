# uispace Motion Lab

Static Cloudflare Pages demo for **[uispace](https://uispace.dev)** pinned at **0.4.0**: spring tuning, React vs Web Component adapters, and offline maps.

## Run

```bash
cd apps/uispace-motion-lab
bun install
bun run dev
```

Production build (relative assets for Pages):

```bash
bun run build
bun run preview
```

## What’s inside

- **Spring lab** — stiffness, damping, and mass sliders map to `--us-motion-scale`, `--us-motion-bounce`, and theme spring durations; toggle forced reduced motion beside full springs.
- **React gallery** — registry adapters for dock, number ticker, magnetic button, progress ring, `Motion`, choropleth map, and globe (`world-atlas` TopoJSON, no API keys).
- **Web Components** — matching `us-*` tags from vendored registry web adapters + `@uispace/web@0.4.0`.

## Verification

Headless check against the **built** app (SwiftShader software GL for the globe canvas):

```bash
bun run build
bun scripts/capture-verify.mjs
```

Artifacts land in `/opt/cursor/artifacts/` when run from a cloud agent.

## Docs

- Upstream pin and vendored files: [UPSTREAM.md](./UPSTREAM.md)
- Lockfile age audit: `bun run audit:lockfile`