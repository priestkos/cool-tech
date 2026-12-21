# Sakuga VFX Lab — PLAN

**Goal:** Static lab that loads real vendored Sakuga VFX `core.js` and 30 control scripts, with a 31-card gallery, intensity/reduced-motion panels, form playground, and safe source viewer.

## Single-user MVP

1. Vite + TypeScript shell (no React); classic script loading via `?url` assets.
2. Gallery: all 30 controls, button shown twice (31 cards), per-card + global intensity, event readout, view source.
3. Optional 38-word katakana specimen bar via `SakugaFX.paint()`.
4. Playground: compose form-associated controls in a real `<form>` with add/remove/reorder.
5. Reduced-motion toggle via documented `core.js` patch (`setCalm` / `clearCalm`).

**Out of scope:** npm package, upstream gallery HTML, React/Tailwind, backend APIs.

## Stack

- Bun + Vite 8.4.4 + TypeScript 6.0.3 — static subpath deploy (`base: './'`).
- Vendored upstream at commit `7528b254aad27dbb60273ad37961457139da6680`.

## Deferred

- Theme/accent tuner UI beyond `fxScale` global slider.
- Automated Playwright gallery regression grid.