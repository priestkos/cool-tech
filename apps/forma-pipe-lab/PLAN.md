# Forma Pipe Lab — plan

## Goal

Browser lab for editing Forma-Pipe scripts with live WASM eval, three.js GLB preview, Forma four-view PNG, face-selector highlighting, exports, and pipe scrubber.

## MVP

- Pipe editor with mug / bracket / enclosure presets (`forma-3d@0.4.2`).
- Debounced eval → stats, watertight, bbox; GLB → three.js; PNG → four-view panel.
- Face selector dropdown → `mat(..., faces=)` highlight in viewer.
- GLB / STL / 3MF / STEP downloads; scrubber replays `|` stages.
- Static Vite build; unit tests for presets, scrubber, face highlight helper, export bytes.

## Stack

- Bun, Vite 8, React 19, shadcn minimal, Tailwind 4, three 0.187.0, forma-3d 0.4.2 (WASM fetched in browser).

## Deferred

- SVG blueprint panel, MCP bridge, mobile-specific layout polish beyond smoke sizes.