# tui Terminal Lab

Terminal demos around **[tui@0.2.0](https://www.npmjs.com/package/tui)** (Vercel Labs, Apache-2.0). Requires **Node.js ≥ 24**. Upstream pin and license: [`UPSTREAM.md`](./UPSTREAM.md).

## Install

```bash
cd apps/tui-terminal-lab
bun install
bun run audit:lockfile
```

## Run apps

Use Node 24+ (`node --version`). On this machine, Node 24 may be installed via nvm at `~/.nvm/versions/node/v24.23.0/bin/node`.

| Command | What it does |
| --- | --- |
| `npm run picker` | Listbox with filter, pick log, and **MCP agent** (`agentServer`) |
| `npm run ridgeline` | Animated per-endpoint latency ridgeline (mock data) |
| `npm run chat` | Markdown assistant reply streamed token-by-token (mock, no API) |
| `npm run mcp:demo` | Stdio MCP client: `initialize` + `tools/list` for `picker mcp` |

### MCP (picker)

1. Terminal A: `npm run picker` (interactive app + agent socket).
2. Terminal B: `npm run mcp:demo` — prints `snapshot` and `act` tool names.

The MCP server entrypoint is the one-line upstream pattern: `agentServer({ name })` on `runApp`, then `node src/apps/picker.ts mcp`.

### Keys

- **Picker**: arrows, Enter, type to filter, Ctrl+O add item, Tab between regions.
- **Ridgeline / chat**: `q` or Ctrl+C to quit; chat: Space to send another mock question.

## Tests and checks

```bash
bun test
bun run typecheck
bun run build          # static shell + typecheck (terminal apps stay local)
npm run capture:frames # writes docs/captures/picker-frame.txt via createTestApp
```

## Recorded output

Committed artifacts under [`docs/`](./docs/):

- Screenshot of the ridgeline app in a terminal (~1440×900).
- Screen recording covering picker, ridgeline, and chat (~narrow terminal width).

## Static site

This app is on the **PENDING** list in `scripts/make-index.mjs` because it needs a real terminal runtime. The Vite build only ships a short HTML notice; playgrounds are not hosted here.

## Age audit

`lockfile-age-audit.json` records that every locked package was published at least 72 hours before install (`bunfig.toml` `minimumReleaseAge = 259200`).