# LOSAT Blast Lab

Interactive demo of [LOSAT](https://github.com/satoshikawato/LOSAT) Web: local BLAST-style search with real WebAssembly reactors in the browser. Sequences stay on your device.

- **Upstream:** [satoshikawato/LOSAT](https://github.com/satoshikawato/LOSAT) @ `484e9752a548086c158d89fe1fb644a37ccfe1c0` (2026-12-22, MIT)
- **Live reference (newer than this pin):** [losat.app](https://losat.app)
- **Announcement:** [X post](https://x.com/KawatoSatoshi/status/2135358804850249992)

## Run locally

```bash
cd apps/losat-blast-lab
bun install
bun audit
bun run build
```

Serve `dist/` with the app mounted at `/apps/losat-blast-lab/` (see `scripts/capture-walkthrough.mjs` for a minimal static server).

## Using the demo

The bar above the LOSAT UI loads bundled FASTA pairs (from upstream test fixtures) into the real query and subject fields. Choose a program tab (BLASTN, BLASTP, BLASTX, TBLASTN, TBLASTX), adjust parameters if needed, then **Run LOSAT**. Results include Graphic Summary, Descriptions, Alignments, Dot Plot, and raw Outputs.

Samples live in `samples/` (also copied into `dist/samples/` on build). See `UPSTREAM.md` for provenance and build notes.

## Rebuild from source (maintainers)

1. Clone LOSAT and checkout `484e9752a548086c158d89fe1fb644a37ccfe1c0`.
2. `python3 web/adapter/tools/build_reactors.py --target-dir <target> --output-dir <reactors>`
3. `cd web && npm ci && LOSAT_WEB_REACTORS=<reactors> npm run build -w losat-web -- --base=/apps/losat-blast-lab/`
4. Replace `web/` from `web/app/dist`, run `node scripts/patch-web.mjs`, refresh `samples/` and docs as needed.