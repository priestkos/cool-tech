# Tahoe UI Agent Board

## Goal

Ship a static Cloudflare Pages demo that showcases every Tahoe UI 0.1.4 component with live chrome controls, and rehearses the documented mock-agent growth-dashboard handoff offline.

## Single-user MVP

- Vite + React 19 + Tailwind 4 app at `apps/tahoe-ui-agent-board/` with `base: './'`.
- Vendored Tahoe source via `tahoeui@0.1.4` CLI (`init` + `add` all components).
- Two views: component gallery (nav + 26 demos) and growth board (scripted CAC promotion + filter handoff).
- Repo tracking file, catalog entry, lockfile age audit, Playwright verification artifacts.

## Out of scope

- Real LLM or API keys, deploy automation, upgrading past Tahoe 0.1.4.

## Stack

- Bun, Vite 8.3.7, React 19, Tailwind 4, Playwright — matches other `cool-tech` static demos.

## Deferred

- Cloudflare deploy path wiring (catalog entry only for now).