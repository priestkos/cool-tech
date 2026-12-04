# Inkworks Drafting Lab — Plan

## Goal

Local offline lab hosting the real Inkworks kit (pinned commit) inside a Bun + Vite + React + shadcn shell with phase info panel and mirrored controls.

## MVP

- Fetch and commit unmodified upstream kit JS/CSS/HTML under `upstream/inkworks-kit/`.
- Vite serves kit with local fonts and npm `three@0.169.0` (no Google Fonts, no vendored three in git).
- React shell: iframe host, mechanism/layout pickers, shadcn phase info panel, mirrored playback controls where `window.__sheet` allows.
- Bun tests: PIN hashes, mechanism exports, engine cycle/offsets, phase derivation, zero external requests (preview).
- Browser smoke (desktop + mobile), screenshot + video for PR.

## Out of scope

- Python kit tools, upstream patches, merging PR.

## Stack

- Vite 8 + React 19 + TypeScript + Tailwind 4 + shadcn (match `talking-marble-voice-lab`).
- `three@0.169.0`, `@fontsource/*` for offline fonts.
- Playwright for smoke only.

## Tasks

1. `scripts/fetch-upstream.ts` → kit files + LICENSE + PIN.md hashes.
2. Vite inkworks kit plugin (serve upstream, transform HTML at serve time only).
3. React UI slices: host iframe, toolbar, phase panel.
4. Tests + smoke + README + tracking JSON.