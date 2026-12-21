# Swash Beach Lab

Interactive lab packaging [Zicore/swash](https://github.com/Zicore/swash) (MIT) — real-time ocean, surf, and sand on WebGPU.

- **Upstream commit:** `339d120f44c268ef43c3d9b30b94b7cc63fcadc8`
- **Live upstream demo:** https://zicore.github.io/swash/ (requires WebGPU)

## Run locally

```bash
cd apps/swash-beach-lab
bun install
bun run dev
```

Open the URL Vite prints (default port `5180`). Query flags match upstream (`?scene=beach|lagoon`, `?quality=low|medium|high|ultra`, `?lang=en|de`, `?lock=play` for automated pointer lock).

## Build

```bash
bun run build
bun run build -- --base=/apps/swash-beach-lab/
bun run preview
```

## Compliance

- `bunfig.toml` enforces `minimumReleaseAge = 259200` (72h).
- `bun run audit:lockfile` refreshes `lockfile-age-audit.json`.

See `UPSTREAM.md` for vendored paths, LFS verification, and pruned upstream tree.