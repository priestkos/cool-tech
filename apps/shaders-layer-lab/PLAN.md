# Shaders Layer Lab — plan

## Goal

Browser lab wrapping the real **`shaders@5.0.1`** npm package: stack layers, tune props, presets, and copy JSX.

## MVP (in scope)

- Layer stack builder (add / reorder / toggle / blend / opacity)
- Prop panel from registry `propsMetadata`
- Preset gallery (gradient, glass+distortion, cursor trail)
- Copy JSX via `shaders/react/codegen`
- WebGPU status badge + fallback message
- Unit tests for stack model + JSX serializer
- Static Vite build; lockfile age audit

## Out of scope

- Shaders desktop app, MCP, CLI, API keys, runtime network

## Stack

| Piece | Rationale |
|-------|-----------|
| Bun + Vite 8 + React 19 + TS | cool-tech lab standard |
| shadcn minimalist | Control chrome |
| `shaders@5.0.1` (MIT) | Brief pin; real WebGPU components |

## Tasks

1. Scaffold, `UPSTREAM.md`, tracking JSON, lockfile audit
2. Stack model + registry catalog + presets
3. Preview canvas + prop panel + copy JSX
4. Tests, build, docs screenshot/video