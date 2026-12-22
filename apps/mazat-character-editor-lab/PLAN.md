# Mazat Character Editor Lab — plan

## Goal

Ship the real Maravilla Labs Mazat browser editor inside `priestkos/cool-tech` as a static Vite lab with a curated `public/library/` under 50 MB, pinned dependencies, and software-GPU verification captures.

## MVP scope

- Vendored upstream editor at commit `235ef9f24057759fb42347df7ea4d60bb1aef7cd` (Mazat 1.0.2).
- Static build (`bun run build`, subpath base for Pages).
- Curated library: Lumi template, Yvette-Proto new-character path, essential wardrobe/motion subset; no `stock/data`, no `items/` stock blobs, `index.json` `items: []`.
- Lab chrome + `UPSTREAM.md`, `lockfile-age-audit.json`, tracking record, screenshots + WebM walkthrough.

## Out of scope

- Full 1.6 GB upstream library, MCP server, marketing site, desktop ZIP, Cloudflare deploy in this PR.
- Merging the PR.

## Stack

- Bun + Vite 8.4.4, three 0.187.0, @pixiv/three-vrm 3.6.1 (exact pins, 72h+ packages).
- Playwright (headed Chromium + ANGLE llvmpipe) for verification artifacts.

## Tasks (completed)

1. Pin upstream age check (`235ef9f` still newest commit ≥72h).
2. Vendor editor `src/`, `index.html`, hero posters, `LICENSE`.
3. `scripts/curate-library.mjs` — compose-trace + essential wardrobe rows.
4. Vite library copy plugin, lab chrome, slim template list.
5. `bun audit`, lockfile age audit, build + captures.