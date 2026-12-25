# LOSAT Blast Lab — plan

## Goal

Ship the real LOSAT Web UI and WebAssembly reactors (pinned upstream commit `484e975`) as a static cool-tech demo at `/apps/losat-blast-lab/`, with bundled FASTA pairs and no FakeEngine.

## MVP scope

- Vendored production build from `LOSAT_WEB_REACTORS` + Vite `--base=/apps/losat-blast-lab/`.
- Bun `build` copies `web/` → `dist/` and includes `samples/`.
- Thin lab bar: load BLASTN / BLASTP / TBLASTX bundled pairs into the real paste inputs.
- Docs, lockfile-age audit, screenshots, and walkthrough video.

## Out of scope

- Upstream Rust/Vue sources in-repo, CI changes, root `_headers`, Google Analytics, Example/NCBI fetches in verification.

## Stack

- **Runtime:** static files only (prebuilt LOSAT Web).
- **Tooling:** Bun + small Node copy/patch/capture scripts; Playwright dev-only for captures.

## Tasks (done)

1. Build reactors at pin via `build_reactors.py`.
2. `npm ci` + production web build with reactors and subpath base.
3. Vendor `web/`, patch manifest + lab chrome, bundle samples.
4. Playwright verification (serial reactor, no COI, no FakeEngine banner).
5. Tracking record + PR artifacts.