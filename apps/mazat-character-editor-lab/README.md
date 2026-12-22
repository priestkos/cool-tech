# Mazat Character Editor Lab

Interactive lab build of [Mazat](https://github.com/maravillalabs/mazat) (MIT) — the real browser character studio vendored from commit `235ef9f24057759fb42347df7ea4d60bb1aef7cd`. The [live upstream editor](https://mazat.maravilla.fun/studio/) ships the full ~1.6 GB library; this demo uses a **curated slim subset** (see `UPSTREAM.md`).

## Run locally

```bash
cd apps/mazat-character-editor-lab
bun install
bun run dev
```

Open the printed local URL (root `/`).

## Build (Cloudflare Pages path)

```bash
bun run build -- --base=/apps/mazat-character-editor-lab/
```

Output: `dist/index.html` and `dist/library/` beside bundled assets.

## Audit

```bash
bun audit
bun run audit:lockfile
```

## Curated library

Regenerate from a full upstream checkout at the pinned commit (not stored in this repo):

```bash
# from mazat repo root at 235ef9f
node scripts/curate-library.mjs /path/to/apps/mazat-character-editor-lab/public/library
```

## Slim lab differences

- **Templates:** Lumi only in the gallery (full upstream has 12).
- **New character:** female starter (Yvette-Proto) only in this subset; Rimor omitted to stay under the 50 MB asset cap.
- **Hero:** poster WebPs only (no full-scene MP4s).
- **Asset library dialog:** local stock downloads disabled (`items: []`); factory stock remains upstream-only.

## Verification artifacts

Committed under `docs/` and copied to `/opt/cursor/artifacts/` during capture:

- `mazat-desktop-1440x900.png`
- `mazat-mobile-390x844.png`
- `mazat-walkthrough.webm`
- `mazat-webgl-renderer.json`

Capture (requires Playwright Chromium + display for WebGL):

```bash
node scripts/capture-verification.mjs
```