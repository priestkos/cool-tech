# ExcaliFlow Flow Lab — Plan

## Goal

Offline lab embedding the real ExcaliFlow single-file engine (`awesome-llm-apps` commit `25204d2c`) in a Bun + Vite + React + shadcn shell, with local fonts only.

## MVP scope

- Vendored engine under `public/excaliflow/` (font URL rewrite only)
- React chrome: template picker, flow-mode + speed, canvas tab shortcuts, export triggers
- Full-bleed iframe preserving official UI
- Bun tests: markers, font pins, zero CDN, no pruned upstream files in `public/`
- README + THIRD_PARTY_LICENSES + tracking JSON

## Out of scope

- Commit `afec4664` MCP / AI proxy
- Clean-room diagram engine
- Patch engine logic beyond fonts

## Stack

Bun + Vite 8.3.5 + React 19.3.1 + TS 6.0.3 + shadcn minimalist — same pins as recent cool-tech labs.

## Tasks

1. Vendor engine + fonts from pin commit
2. Scaffold shell + iframe wiring
3. Tests + documentation
4. Browser smoke + PR artifacts