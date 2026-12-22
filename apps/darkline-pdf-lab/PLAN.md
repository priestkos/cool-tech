# Darkline PDF Lab — plan

## Goal

Ship the real Darkline v1.1.0 browser build (Rust → WASM via Rune) under `apps/darkline-pdf-lab/` on cool-tech Pages, with docs and verification captures.

## Single-user MVP

- Serve upstream web output at `/apps/darkline-pdf-lab/` via a Bun `build` copy step.
- Fix privacy-policy link to `https://anoma.ly/darkline/privacy/`.
- README + UPSTREAM.md + licenses + tracking record.
- Walkthrough screenshot and video after Playwright verification.

**Out of scope:** OCR showcase, CLI/MCP inspector, custom PDF UI, upstream source in git.

## Tasks

1. Clone `anomalyco/darkline` at tag `v1.1.0`, run `scripts/web.sh --opt --out`.
2. Prune `*.d.ts` and `.rune-web-build-manifest`; vendor output into `web/` (or root as upstream layout).
3. Patch `index.html` privacy link; update `<title>`/meta for lab context.
4. Add `package.json`, `bunfig.toml`, copy `build` script, `bun.lock`, lockfile audit.
5. Copy licenses from upstream; write `UPSTREAM.md` with hashes and file lists.
6. Playwright captures (desktop/mobile); commit compact copies under `docs/`.
7. PR with tracking JSON; wait for CI/CodeQL.

## Stack

- **Runtime:** committed Darkline static WASM bundle (no npm runtime deps).
- **Tooling:** Bun for `build` only; Playwright devDependency for capture script.
- **Deploy:** `scripts/build-site.sh` → `bun run build` → `dist/`.

## Deferred

- Bump pin when `v1.1.1+` clears 72h and sizes are re-verified.
- Optional extra sample PDFs.