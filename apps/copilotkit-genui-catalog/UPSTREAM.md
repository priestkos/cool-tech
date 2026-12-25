# Upstream: CopilotKit

| Field | Value |
|-------|--------|
| Repository | https://github.com/CopilotKit/CopilotKit |
| npm scope | `@copilotkit/*` |
| Pinned package | `@copilotkit/react-core` |
| Version | **1.93.1** |
| Published (UTC) | 2026-12-20T00:27:52.179Z |
| License | MIT |
| Tag (reference) | [v1.93.1](https://github.com/CopilotKit/CopilotKit/tree/v1.93.1) |

This lab consumes the published npm package only (no vendored CopilotKit source). `@copilotkit/runtime` is intentionally omitted — markdown transport + mock client agent do not require it.

**Zod:** `@a2ui/web_core@0.15.0` requires Zod 3 internals. The app pins **zod@4.6.7** for `bun audit` and vendors **10** reachable **zod@3.25.76** ESM files under `vendor/zod-v3/` (see `vendor/zod-v3/UPSTREAM.md`), resolved at build time via `vite.config.ts`.

Docs: [Generative UI components](https://docs.copilotkit.ai/generative-ui/components)