# Darkline PDF Lab

Interactive demo of [Darkline](https://github.com/anomalyco/darkline) v1.1.0 — a free PDF viewer and editor (Rust + Rune → WebAssembly) that runs entirely in the browser. Files stay on your device.

- **Upstream:** tag `v1.1.0`, commit `3ff199c58f0ca74cedf83c9dd8ed514bde998804`
- **Announce:** [Anomaly on X](https://x.com/anomalyco/status/2133918292561789087) (Dec 18, 2026)
- **License:** MIT OR Apache-2.0 (see `LICENSE-MIT`, `LICENSE-APACHE`)
- **Build details:** `UPSTREAM.md`

## Run locally

```bash
cd apps/darkline-pdf-lab
bun install
bun run build
```

Serve `dist/` under `/apps/darkline-pdf-lab/` (same path as Cloudflare Pages). Example:

```bash
cd dist && python3 -m http.server 8787
# open http://localhost:8787/ (use a reverse proxy or path prefix to match Pages)
```

Or from repo root after build:

```bash
python3 -m http.server 8787 --directory apps/darkline-pdf-lab/dist
```

## What to try

Use **Try the sample**, open your own PDF with **Open…** or drag-and-drop, highlight text, edit text, fill forms on page 2, redact, and **Save a copy**. OCR is present in the vendored build but not featured in this lab (it would fetch models from the network).

The first-visit notice’s privacy link points at the upstream policy: `https://anoma.ly/darkline/privacy/`.

Sai approved this demo on Dec 22, 2026 at 9:49 AM IST (`Approve Darkline`).