# tui Terminal Lab — plan

## Goal

Demonstrate Vercel Labs `tui@0.2.0` with four runnable terminal apps (picker, latency ridgeline, Markdown chat stream, MCP exposure) plus unit tests and capture scripts.

## Single-user MVP

- In scope: keyboard listbox with filter, animated ridgeline from mock endpoint latency, mocked Markdown token streaming, `agentServer` MCP wiring, README, docs artifacts, lockfile audit.
- Out of scope: scriptc native builds, real LLM calls, Cloudflare deploy, network beyond localhost MCP socket.

## Tasks

1. Scaffold `package.json`, `bunfig.toml`, pin `tui@0.2.0`, audit lockfile age.
2. Extract testable libs: picker filter, ridgeline histograms per endpoint, stream chunking, MCP tool metadata.
3. Implement `src/apps/picker.ts` (with `agentServer`), `ridgeline.ts`, `chat-stream.ts`.
4. Unit tests + `createTestApp` smoke captures; `mcp-client-demo` script.
5. Terminal screenshot/video under `docs/`, tracking + `UPSTREAM.md`, PENDING index entry.

## Stack

- **Node ≥ 24** — required by `tui`; run apps with native TypeScript execution.
- **Bun** — install, tests, repo convention.
- **tui@0.2.0** — real terminal UI (Apache-2.0).

## Deferred

- scriptc native binaries, CI Node 24 matrix note, multi-user state.