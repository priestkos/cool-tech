# img-auto-parallax Lab

Demo lab for Anthony Fu’s [`img-auto-parallax@0.3.2`](https://www.npmjs.com/package/img-auto-parallax) Web Component (depth + parallax on-device).

```bash
cd apps/img-auto-parallax-lab
bun install
bun run dev
```

Scripts: `typecheck`, `test`, `build`, `audit:lockfile`.

See [UPSTREAM.md](./UPSTREAM.md) for version pin, licenses, and commit mapping.

## Hosting

`bun run dev` and `bun run preview` load models from `node_modules`. The production bundle also emits `onnxruntime-web` asyncify WASM (~29 MiB), above Cloudflare Pages' 25 MiB per-file cap, so `scripts/make-index.mjs` keeps this app on the PENDING list.