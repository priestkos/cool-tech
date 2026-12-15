# Hallmark Slop-Lint Lab

Static demo of [Hallmark](https://github.com/Nutlope/hallmark)’s real `sloplint` on sloppy vs cleaned landing fixtures, with build-time render results, eight viewport widths, and the 50-theme catalog.

## Run

```bash
cd apps/hallmark-slop-lint-lab
bun install
bun run dev
```

Production build (regenerates lint JSON via upstream `sloplint --render`):

```bash
bun run build
bun run preview
```

## Checks

```bash
bun run typecheck
bun test src
bun run smoke
bun run audit:lockfile
```

Upstream is pinned at `04977e15f3dfd6ee4b74c887dac3eb52665d6c92` under `vendor/hallmark/`. See `UPSTREAM.md`.

`bun run build` runs `lint:generate` first and needs Chrome via `CHROME_PATH` or `/usr/local/bin/google-chrome`. `scripts/build-site.sh` runs that same script (with `--base` appended for Vite), so the site build needs Chrome too. `lint:generate` rewrites `public/lint/sloppy.json` and `public/lint/cleaned.json`. A failed lint step fails the whole site build and leaves `site-dist` unchanged. Vendored scripts carry local CodeQL patches; the table is in `UPSTREAM.md`. This app has no directory entry in `.github/dependabot.yml`.
