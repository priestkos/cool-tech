# Anagram Detector Lab — plan

## Goal

Ship a single-user lab that runs the real MIT `cal-data-audit/anagram` Ettin 400M detector on CPU behind a local JSON API and a Vite + React UI.

## MVP (in scope)

- Vendored detect-only import graph from commit `78fec08c`.
- Python `GET /api/health` and `POST /api/analyze` with generic error responses.
- React UI: samples, editor, verdict, highlights, segment table, raw JSON.
- `PENDING` index entry (Python + ~1.58 GB HF weights at runtime).

## Out of scope

- AGPL `anagram-plugin`, training/generation CLIs, Cloudflare deployment.

## Stack

- **UI:** Bun, Vite 8.4.4, React, shadcn minimalist preset.
- **Backend:** Python 3.11+, PyTorch CPU, `transformers==5.19.0` (CVE-safe vs upstream 4.57.6).

## Deferred

- GPU graphs path, Qwen 0.8B variant, hosted inference.