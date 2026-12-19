# TLA-ts Lab — plan

## Goal

Ship a single-user Formal Verification Workbench that runs the real `tla@0.0.21` transpiler and model checker against editable TypeScript state machines, with preset buggy/fixed pairs, TLA+ output, counterexample stepping, and fix-and-reverify.

## MVP (in scope)

- Bun API on loopback invoking **Node 26** for `compile` + `check` (TLA-ts host recording).
- Vite + React + shadcn UI: editor, presets, TLA+ viewer, metrics, trace stepper, buggy/fixed toggle.
- Five presets with verified buggy counterexamples and fixed passes.
- Unit tests, Playwright smoke, lockfile age audit, `bun audit` clean.
- Desktop/mobile screenshots and `.webm` walkthrough.

## Out of scope

- Cloudflare/static-only hosting (listed in `scripts/make-index.mjs` PENDING).
- Mocked verification results or client-side `compile`.
- Multi-user auth, persistence, custom deployment.

## Stack

| Piece | Choice | Why |
|-------|--------|-----|
| Runtime | Bun + Node 26 worker | TLA-ts `compile` requires Node host capture |
| UI | Vite 8.4.4 + React 19 + shadcn | Repo standard for demos |
| Verification | `tla@0.0.21` | Pinned upstream per brief |

## Tasks

1. API + Node verify worker + preset corpus.
2. Workbench UI (editor, TLA+, trace, toggle).
3. Tests, audit artifacts, captures, tracking + PR.

## Deferred

- Browser WASM port of TLA-ts when upstream supports it.
- Published Cloudflare preview (static index excludes server demos).