# Directed Lighting Lab — plan

## Goal

Browser lab for the real **directed-lighting** kit (pinned git commit), showing coexist-mode integration on a simple Three.js scene with before/after, look themes, diagnostics, and WebGPU fallbacks.

## MVP (in scope)

- Sample ground + meshes + game-owned point light; `createDirectedLighting` in default coexist mode
- Before/after via `rig.setEnabled()`
- All seven shipped `LOOK_THEMES`, picker, JSON export, `?look=` share links restored on load
- Toggles: volumetrics/god rays, post stack; time-of-day via `rig.daylight.setHour()`
- Live `rig.check()` panel
- WebGPU badge + non-crashing fallback when unavailable
- Static Vite build, unit tests for look URL/JSON helpers

## Out of scope

- Path tracing, ray tracing, glTF drop, multi-scene demo port
- npm publish of directed-lighting; full Playwright render suite from upstream

## Stack

| Piece | Rationale |
|-------|-----------|
| Bun + Vite 8 + React 19 + TS | Matches recent cool-tech labs |
| shadcn minimalist | Control chrome |
| Vendored `directed-lighting@41f8a54…` | Brief pin; not on npm |
| three@0.187.0 WebGPU | Upstream peer |

## Tasks

1. Vendor upstream at `41f8a54e0c8e8f7abe83224946d979c5e20f8009`, document in `UPSTREAM.md`
2. Scene + rig loop (drop-in pattern from upstream `demo/dropin.js`)
3. React panels: enable, looks, sun, FX toggles, check, share
4. Tests + lockfile age audit + docs screenshot/video