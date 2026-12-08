# Web Fetch Lab

A single-screen lab for [`@ai-sdk/tool-web-fetch`](https://github.com/vercel/ai/tree/main/packages/tool-web-fetch) (AI SDK Web Fetch Tool). Paste a URL to compare **raw HTML** with the **Markdown** the model receives, tune safety switches, and run a mock agent that demonstrates prompt-injection exfiltration vs blocking.

- Source buzz: [@aisdk on X](https://x.com/aisdk/status/2113669323483128111)
- Docs: [AI SDK Web Fetch tool](https://ai-sdk.dev/docs/ai-sdk-core/tools#web-fetch-tool)

## Run locally

```bash
cd apps/web-fetch-lab
bun install
bun run dev
```

Open the Vite URL printed in the terminal (default port 5173). No API key is required; the chat panel uses `MockLanguageModelV4` from `ai/test`.

Optional: copy `.env.example` to `.env` and set `OPENAI_API_KEY` to enable the **Real model** toggle.

## Server security and fetch policy

The API binds `127.0.0.1`, requires a loopback Host, a loopback Origin when present, and JSON on POST; it grants no CORS. This is browser cross-site protection, not authentication against other local processes or untrusted loopback applications. Request bodies are limited to 64 KiB. Only fetch content and use API keys on a trusted local machine.

Outbound fetches (raw, manual tool, and chat tool) are restricted to exact server-owned hostnames. By default these are `ai-sdk.dev`, `example.com`, `fixture.web-fetch-lab.example`, and `attacker.example`; configure `WEB_FETCH_LAB_ALLOWED_DOMAINS` on the server as a comma-separated replacement list. UI domain settings can narrow tool access, never expand it. Redirects are rejected. Each response is limited to 1 MiB while streaming and 10 seconds, including the response body. The fixture and attacker hosts are simulated only when fixture transport is enabled and are never contacted over the network; never add a domain you do not trust. The underlying transport validates literal addresses but does not pin DNS: use trusted DNS and network egress controls; do not rely on it as a private-network SSRF boundary.

For a trusted local development upstream only, set both `WEB_FETCH_LAB_ALLOWED_DOMAINS=127.0.0.1` and `WEB_FETCH_LAB_TRUSTED_LOCAL_ORIGIN=http://127.0.0.1:PORT`. This grants the raw fetch access to that exact local origin; the SDK tool continues to block private addresses. Do not use this opt-in with an untrusted upstream.

## Tests

Run `bun test` for the automated HTTP and unit tests. For the Chromium UI regression, start the dev server and run `node scripts/browser-errors.mjs` in another terminal (set `CHROMIUM` or `WEB_FETCH_LAB_URL` if needed). The browser test uses fixture transport for successful requests and simulates server and network failures in the browser.

## Architecture

- **Bun.serve** (`server/index.ts`) runs the web fetch tool server-side (`POST /api/fetch`, `POST /api/chat`, `GET /api/fixtures/injection`).
- **Vite** proxies `/api` to the Bun server (`scripts/dev.ts` starts both).

## Prompt-injection fixture transport

The bundled injection page uses hostname `fixture.web-fetch-lab.example`. The default tool transport blocks localhost/private networks, so we **cannot** serve this fixture from a local Bun HTTP port and fetch it through the stock transport.

Instead, when **Fixture transport** is enabled (automatically for the injection preset), the server passes a custom `fetch` that:

1. Returns the bundled HTML for `fixture.web-fetch-lab.example` in-process.
2. Simulates `attacker.example` responses in-process so the demo can show a “leak” without sending bytes anywhere.

Real public URLs use the provider URL validator, but this custom Bun transport does not pin DNS. Use trusted DNS and network egress restrictions.

## Pinned versions

- `@ai-sdk/tool-web-fetch@1.0.0`
- `ai@7.0.150`
- `@ai-sdk/provider-utils@5.0.87`

`bunfig.toml` sets `minimumReleaseAge = 259200` (72 hours).
