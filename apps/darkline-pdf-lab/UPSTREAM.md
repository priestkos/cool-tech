# Upstream: Darkline v1.1.0

| Field | Value |
| --- | --- |
| Repository | https://github.com/anomalyco/darkline |
| Tag | `v1.1.0` (lightweight) |
| Commit | `3ff199c58f0ca74cedf83c9dd8ed514bde998804` |
| Commit time (UTC) | 2026-12-19T01:03:00Z |
| Commit time (IST) | 2026-12-19, 6:33 AM |
| Release published (UTC) | 2026-12-19T01:52:19Z |
| Release published (IST) | 2026-12-19, 7:22 AM |
| License | MIT OR Apache-2.0 (`LICENSE-MIT`, `LICENSE-APACHE`) |

## Git dependencies (from `Cargo.lock` at this tag)

| Crate | Revision |
| --- | --- |
| Rune (`anomalyco/rune`) | `d525746df3cf35fdf6750bd2aba2d673360559ea` |
| Psychoscript | `48b57eb7aa1439944832d96c3f12b411bf782526` |

## Build (this lab, 2026-12-22)

```bash
git clone --depth 1 --branch v1.1.0 https://github.com/anomalyco/darkline.git
cd darkline
bash scripts/install-binaryen.sh   # Binaryen 125 wasm-opt
rustup toolchain install 1.99.1
rustup target add wasm32-unknown-unknown --toolchain 1.99.1
cargo install wasm-bindgen-cli --version 0.2.130 --locked
export PATH="$HOME/.cache/binaryen/version_125/bin:$PATH"
bash scripts/web.sh --opt --out /path/to/out
```

| Tool | Version |
| --- | --- |
| Rust | 1.99.1 (`rust-toolchain.toml`) |
| wasm-bindgen-cli | 0.2.130 |
| Binaryen wasm-opt | 125 |
| Python | 3.12 |

**Output:** build stamp `1.1.0+77ecc572353e`, **95** files vendored under `web/` (after prune), **37,379,497** bytes total in `web/` (excluding `node_modules`, `dist`, docs).

### SHA-256 (content-addressed paths)

| File | SHA-256 | Bytes |
| --- | --- | --- |
| `wasm/.../app_bg.wasm` | `bc19c39246c16d3c7078628d81a3f9e002688fea765a83c8af955f4c2b615870` | 24,751,947 |
| `app.data` | `e3b87271b8d5e29dd7af1fb805a3445968183806c7bba2e567216c0fa07891aa` | 3,960,969 |
| `app.js` | `fb595dc90a0948b3f47482691fad6c6a8d43161ab2b1a89ff60a77b6b1a7bc28` | (see tree) |
| `ocr/ocr_bg.wasm` | `0a3e3ae32488726702f6c2465255647fb2defbe98136b1cc617dbed0ab607a6d` | 2,701,784 |

Largest file `app_bg.wasm` is under Cloudflare Pages’ 26,214,400-byte per-file limit (~1.4 MiB headroom).

### Pruned before commit

- All `*.d.ts` (wasm-bindgen / rune build metadata)
- `.rune-web-build-manifest`
- Entire upstream Rust tree (`crates/`, `apps/`, `scripts/` sources, etc.)

### Kept files

Everything under `web/` reachable from `index.html`, module graph (`app.js`, `boot.js`, `snippets/`), `sw.js` precache (`FILES` in `sw.js`), lazy `fonts/*.z` on text edit, `locales/*.bin` by language, `ocr/` on demand, `drive.js` only if Google Drive is connected. Full list: 95 paths (see `find web -type f`).

## Vendored patches (cool-tech lab)

1. **`web/index.html`**: Privacy policy `href` changed from `../privacy/` to `https://anoma.ly/darkline/privacy/` (`rel="noopener"` unchanged). `<title>` → `Darkline PDF Lab`; added `meta description` for the lab.
2. **`web/sw.js`**: Updated precache SHA-256 for `./` (`index.html`) to match the patched HTML (`8cc8fcad…`).

## OCR

The browser build includes `ocr/` (~2.8 MB) so the UI does not 404 if opened, but this demo does not feature OCR: models would fetch from `https://anoma.ly/release/...` (third-party at walkthrough time).