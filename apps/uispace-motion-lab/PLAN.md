# uispace Motion Lab — plan

## Goal

Static Cloudflare Pages demo showcasing **uispace 0.4.0** motion components, spring tuning, React vs Web Component adapters, and offline maps.

## MVP (in scope)

- Registry React adapters (dock, number ticker, magnetic, progress ring, choropleth, globe) vendored from commit `256bfc6b` (Release v0.4.0).
- Matching Web Component adapters via `@uispace/web@0.4.0` + vendored `registry/generated/web/*` at the same commit.
- Spring sliders (stiffness, damping, mass) mapped to `--us-motion-scale`, `--us-motion-bounce`, and duration tokens.
- Live “reduce motion” override on `<html>` for comparison with full motion.
- `world-atlas` TopoJSON, no API keys.
- Playwright capture script for CI-style verification.

## Out of scope

- Upgrading uispace past 0.4.0.
- MapLibre tile maps (optional peer; choropleth + canvas globe only).
- Agent bridge / sound packs.

## Stack

- Vite + React 19 + Tailwind 4 + `@uispace/*@0.4.0` + `animejs` + `world-atlas`.