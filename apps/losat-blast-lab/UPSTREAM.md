# Upstream: LOSAT Web

| Field | Value |
| --- | --- |
| Repository | https://github.com/satoshikawato/LOSAT |
| Commit | `484e9752a548086c158d89fe1fb644a37ccfe1c0` |
| Committed (UTC) | `2026-12-22T06:42:33Z` |
| Committed (IST) | 2026-12-22 12:12 PM IST |
| License | MIT (`LICENSE`) |
| `git describe` | `web-engine-8-g484e9752a` (untagged) |
| Rust toolchain | 1.92.0 (`wasm32-wasip1`, `wasm32-wasip1-threads`) |
| Node (source build) | npm ci in `web/` (Node >= 22.12) |

## Reactor build

```bash
python3 web/adapter/tools/build_reactors.py --target-dir /tmp/losat-target --output-dir /tmp/losat-reactors
```

### Module digests (uncompressed `.wasm`)

| Module | SHA-256 | Bytes |
| --- | --- | --- |
| `losat-web-serial.wasm` | `678b3b424192f2e31f30b55428b88283fbd04f02d7a401c9587a0f878d848aad` | 28,359,201 |
| `losat-web-threads.wasm` | `e09ccfb67d2502f68c639a5d3e50db2033f6040dee79c13996cbd2a1fdb9de73` | 32,843,587 |

### Committed `.wasm.gzip` (under `web/engine/`)

| File | Bytes |
| --- | --- |
| `losat-web-serial-678b3b424192f2e3.wasm.gzip` | 8,875,646 |
| `losat-web-threads-4e1b993eb9fb6964.wasm.gzip` | 9,690,217 |

## Web production build

```bash
cd web
npm ci
LOSAT_WEB_REACTORS=/tmp/losat-reactors npm run build -w losat-web -- --base=/apps/losat-blast-lab/
```

`LOSAT_WEB_GA_MEASUREMENT_ID` was **not** set.

## cool-tech vendoring

- **Kept:** entire `web/app/dist` output (41 upstream files → 40 after prune), plus `lab-samples.js`, bundled `samples/`, docs captures, `LICENSE`, notices (`LICENSE.txt`, `THIRD_PARTY_*`), demo scripts.
- **Pruned:** `web/_headers` (Cloudflare Pages reads headers only at site root; not used for this subpath static app).
- **Not committed:** upstream Rust tree, `web/app/src`, tests, workflows, reactor build dir.

### Subpath / lab patches (`scripts/patch-web.mjs`)

- `index.html`: title/meta, sample bar (no overlap with LOSAT controls at 1440×900 / 390×844), `lab-samples.js`.
- `manifest.webmanifest`: `start_url`, `id`, icon paths under `/apps/losat-blast-lab/`.
- Vite build already rewrote asset/font URLs to `/apps/losat-blast-lab/...`.

No changes to upstream application bundles for CodeQL items 14–15 (no patches required in built chunks).

### Sample FASTA (upstream test fixtures)

| Demo file | Upstream path |
| --- | --- |
| `samples/blastn-query.fasta` | `LOSAT/tests/fasta/outfmt0/multi_query.fasta` |
| `samples/blastn-subject.fasta` | `LOSAT/tests/fasta/outfmt0/multi_subject.fasta` |
| `samples/blastp-query.faa` | `LOSAT/tests/fasta/outfmt0/e2e_protein_query.faa` |
| `samples/blastp-subject.faa` | `LOSAT/tests/fasta/outfmt0/e2e_protein_subject.faa` |
| `samples/tblastx-query.fasta` | `LOSAT/tests/fasta/outfmt0/tblastx_ambig_query.fasta` |
| `samples/tblastx-subject.fasta` | `LOSAT/tests/fasta/outfmt0/tblastx_ambig_subject.fasta` |

### Playwright reachability (2026-12-25)

Network requests while loading BLASTN samples, running search, viewing Hits/Outputs, switching to BLASTP and running again: recorded in `verification-network.json` (25 unique URLs). Serial reactor module was fetched; threaded `.wasm.gzip` was not requested without cross-origin isolation (expected).

**Verification reactor:** **serial** (`crossOriginIsolated: false`, engine build `losat-web-serial.wasm sha256:678b3b424192f2e3`, no FakeEngine banner).

Lazy chunks not fetched in this walkthrough but retained as part of the production graph: `outfmt0-html-*.js`, `thread-worker-*.js`, `memory-keeper-worker-*.js`, threaded engine gzip, latin-ext font files, PWA icons (referenced from HTML/CSS/manifest).

### Committed size (excluding `node_modules/`, `dist/`)

- **Files:** 63
- **Total bytes:** 21,993,539 (~21.0 MiB)
- **Largest file:** `web/engine/losat-web-threads-4e1b993eb9fb6964.wasm.gzip` (9,690,217 bytes)