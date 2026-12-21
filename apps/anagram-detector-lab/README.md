# Anagram Detector Lab

Interactive demo of the MIT [cal-data-audit/anagram](https://github.com/cal-data-audit/anagram) Ettin 400M detector (pinned upstream commit in `UPSTREAM.md`). The UI is static; **real inference runs in a local Python process** and downloads Hugging Face weights on first use (~1.58 GB).

## Prerequisites

- [Bun](https://bun.sh) >= 1.4.4
- Python **3.11** or **3.12**
- ~2 GB free disk for model + fastText language model caches

## Setup

```bash
cd apps/anagram-detector-lab
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
bun install
```

## Development (API + UI)

```bash
cd apps/anagram-detector-lab
bun run dev
```

- Vite serves the UI (default `http://127.0.0.1:5173`) and proxies `/api/*` to the Python server on port **5199** (`ANAGRAM_LAB_API_PORT`). The server binds `ANAGRAM_LAB_API_HOST` (default `127.0.0.1`).
- Override Python with `ANAGRAM_LAB_PYTHON=/path/to/python bun run dev`. The default is `.venv/bin/python`.
- `POST /api/analyze` rejects empty `text` and text longer than 20_000 characters.
- Default model alias is `anagram-0.4b` (`ANAGRAM_MODEL`). First load also fetches fastText `lid.176.bin` (~131 MB).

## Manual API smoke

```bash
.venv/bin/python -m server   # in another terminal
curl -s http://127.0.0.1:5199/api/health | jq
curl -s -X POST http://127.0.0.1:5199/api/analyze \
  -H 'content-type: application/json' \
  -d '{"text":"'"$(head -c 2000 <(curl -sL https://www.gutenberg.org/cache/epub/205/pg205.txt))"'"}' | jq '.verdict,.ai_share,.word_count'
```

## Build (UI only)

```bash
bun run build
bun run preview   # vite preview only; start `.venv/bin/python -m server` yourself
```

`vite.config.ts` proxies `/api` on the dev server. There is no `preview.proxy`, and `preview` does not spawn Python. `scripts/make-index.mjs` lists this app as PENDING: Pages has no Python process for `/api/analyze`.

## Licensing notes

- Vendored detector source: **MIT** (`vendor/anagram/LICENSE`).
- Hugging Face checkpoint `cal-data-audit/anagram-detector` has **no stated license** on the model card; see `UPSTREAM.md` and the in-app notice.
- fastText `lid.176.bin`: CC BY-SA 3.0.