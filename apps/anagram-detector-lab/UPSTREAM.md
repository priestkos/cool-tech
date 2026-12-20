# Upstream: cal-data-audit/anagram

| Field | Value |
| --- | --- |
| Repository | https://github.com/cal-data-audit/anagram |
| Pinned commit | `78fec08c52a7c0d83512bc1a415ef3088eafc368` |
| License | MIT (`vendor/anagram/LICENSE`) |
| HF weights | `cal-data-audit/anagram-detector` revision `68493e3c88e4ff439c3d73a3d28a55f0ba00657c` (Ettin 400M) |

## Vendored files (detect import graph only)

Under `vendor/anagram/src/anagram/`:

- `__init__.py`, `attribution.py`
- `detector/` — `checkpoints.py`, `decode.py`, `ettin.py`, `inference.py`, `language.py`, `__init__.py` (no `qwen.py`)
- `preprocessing/` — full package (pipeline, markdown, trace, repetition, integration)

**Pruned (not shipped):** `cli.py`, `training/`, `generation/`, `evaluation/`, `verify.py`, `data.py`, `overlap.py`, `fingerprints.py`, `manifest.py`, `validation.py`, tests, docs, examples, configs.

## Dependency change vs upstream

Upstream `ettin` extra pins `transformers==4.57.6` (known CVEs). This lab pins **`transformers==5.19.0`** with `huggingface-hub==1.33.0`, `filelock==4.6.1`; verified for inference parity on human, AI, and mixed samples.

## Excluded AGPL component

**Do not vendor** https://github.com/cal-data-audit/anagram-plugin (`AGPL-3.0-or-later` v0.15.0). No code from that repository appears in this app.

## Hugging Face weights license

The checkpoint published at https://huggingface.co/cal-data-audit/anagram-detector does not declare `cardData.license` or ship a `LICENSE` file. Upstream's README notes separate terms on Hugging Face. **Treat weights as use-at-your-own-discretion** and do not commit them to git.

## Runtime downloads

- Ettin checkpoint files via `huggingface_hub.snapshot_download` (~1.58 GB).
- fastText `lid.176.bin` (~131 MB, CC BY-SA 3.0) per upstream `language.py`.