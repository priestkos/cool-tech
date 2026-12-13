# unslop-anything Detector Lab — plan

## Goal

Interactive lab around real `unslop-anything@3.5.0` detector (`scanSource`), with fixtures, live editing, web/mobile context, rules browser, JSON/SARIF export, and a Bun API (detector needs Node `fs` only on the server via `createRequire`).

## MVP (in scope)

- Paste or pick sloppy/clean fixtures; run real detector; list findings with rule, severity, line, snippet, fix.
- Slop score (24-point-style) from findings; compare sloppy vs clean presets.
- Web / mobile / universal platform toggle passed to `scanSource` `kind`.
- Searchable rules list from upstream `rules` export.
- JSON + SARIF export of scan results.
- Responsive UI (~1440×900 and ~390×844).
- Bun backend + Vite proxy; listed in `scripts/make-index.mjs` PENDING.

## Out of scope

- Agent skill install, live app screenshots, treatment/fix passes, network calls, custom detector rules.

## Stack

- **Bun** — install, dev server, tests.
- **Vite + React + TS** — UI.
- **shadcn/ui (base-mira)** — minimalist components.
- **unslop-anything@3.5.0** — real detector (MIT).

## Tasks

1. Pin deps, `bunfig.toml`, `UPSTREAM.md`, lockfile age audit.
2. `server/detector-adapter.ts` wrapping `scanSource` + SARIF/score helpers.
3. `Bun.serve` API + `scripts/dev.ts` + Vite proxy.
4. Lab UI: editor, findings, score, rules, export tabs.
5. Unit tests + browser smoke + docs screenshot/video.

## Deferred

- Cloudflare Workers port of detector (upstream is Node-oriented).
- Multi-file project upload.