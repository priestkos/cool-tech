# Sakuga VFX Lab

Static interactive lab for vendored [Sakuga VFX](https://github.com/finktheartist/sakuga-vfx) web components in `priestkos/cool-tech`.

## Run locally

```bash
cd apps/sakuga-vfx-lab
bun install
bun run dev
```

Vite `base` is `./`. Production build:

```bash
bun run build
bun run preview
# explicit Pages subpath:
bun run build:subpath
```

The site build runs `bun run build -- --base=/apps/sakuga-vfx-lab/` because `vite build` is the last step of `tsc -p tsconfig.json --noEmit && vite build`.

## What’s inside

- **Gallery** — 31 cards (30 controls; button shown as primary + secondary) with live event readouts, per-card intensity, and source viewer. Upstream defines 30 custom elements; see `UPSTREAM.md`.
- **Global tuning** — `SakugaFX.tune.fxScale`, stiffness, sfx size, and reduced-motion override via patched `core.js`.
- **Panel builder** — compose form-associated Sakuga controls in a real `<form>`.
- **Katakana specimen** — 38-word bar using `SakugaFX.paint()`.

Upstream is vendored at commit `7528b254aad27dbb60273ad37961457139da6680`. See `UPSTREAM.md`.

## Compliance

- `bunfig.toml` enforces `minimumReleaseAge = 259200`.
- Run `bun run audit:lockfile` before PRs; record lives in `lockfile-age-audit.json`.