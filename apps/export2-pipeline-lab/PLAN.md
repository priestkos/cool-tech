# Export² Pipeline Lab — plan

## Goal

Single-user static demo of export2-wasm: inspect creative files, chain structural edits, preview, and export without a backend.

## MVP scope

- Vite + React + shadcn minimalist UI
- Real `export2_wasm.wasm` at commit `8c2c2e5`
- Four bundled samples + drag-drop
- Three pipeline toggles (strip hidden, recolor, resize)
- Before/after + export download

## Out of scope

- Full Export² desktop studio, Tauri, Clipen/Hullyeah WASM
- Video/subtitle batch features, MCP, recipes YAML runner

## Stack

- Bun, Vite 8.3.7+, React 19, Tailwind 4, shadcn base-ui primitives
- Upstream worker bridge vendored from `apps/desktop/src/`

## Deferred

- Custom target format picker, multi-file batch, recipe YAML import