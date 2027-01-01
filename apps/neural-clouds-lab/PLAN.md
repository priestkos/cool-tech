# Neural Clouds Lab — plan

## Goal

Ship a static Vite + shadcn shell around Kyle McDonald’s **Neural Clouds** WebGL&nbsp;2 flight player (pinned upstream commit, v1.0.0 volume assets) with timeline, lighting split, sun presets, and a concise technique explainer.

## Single-user MVP

- Full-screen canvas flight using vendored `site/` renderer (import graph only: `flight`, `gestures`, `quality`, `renderer`, public shaders + flight volume bins).
- Controls: play/pause, loop, replay, timeline scrubber, direct↔neural split slider, lighting mode select, sun-angle presets, shot jumps.
- Runs offline after build (`base: './'`), all assets under `public/`.
- Software-GPU Playwright verification script + PR media.

## Out of scope

- `/process` and `/compare` upstream pages, offline CUDA/Python training, tour video export, Playwright upstream smoke suite.

## Stack

- Bun + Vite 8 + React 19 + shadcn (base-mira) — matches other cool-tech shader labs.

## Deferred

- Full upstream gesture/WASD fly mode in the React shell (canvas is view-only; timeline drives the tour path).