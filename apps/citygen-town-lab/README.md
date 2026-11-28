# Citygen Town Lab

Offline lab for [citygen](https://github.com/hxtnv/citygen) **0.1.0** (MIT): procedural towns for three.js — streets, blocks, districts, sidewalks, lane markings, and buildings from a single seed. This is an **independent** cool-tech demo, not an official citygen app.

## Goal

Explore `generateCity` / `buildCityMeshes` with seed + town character controls, zoning overlay from `city.blocks`, camera presets and a main-road fly-through, a data panel with counts and a 2D street minimap, PNG + JSON export, and shareable seed URLs (deterministic round-trip).

## Commands

From `apps/citygen-town-lab/`:

| Command | Purpose |
| --- | --- |
| `bun install` | Install deps (`bunfig.toml` enforces 72h `minimumReleaseAge`) |
| `bun run dev` | Vite dev server (default port 5173) |
| `bun test` | Bun tests against the real package |
| `bun run typecheck` | `tsc -b` |
| `bun run build` | Production build (reports gzip sizes in the log) |
| `bun run smoke` | Playwright smoke (expects dev server; set `CITYGEN_LAB_PORT`) |

Production bundle (Nov 2026 build): **~1,109 kB** JS minified (**~327 kB** gzip) plus CSS.

## Architecture

- **Bun + Vite + React 19 + TypeScript** SPA, **shadcn/ui** controls
- **citygen@0.1.0** from npm — `generateCity`, `buildRoadMeshes`, `buildBuildingMeshes`, `buildTreeMeshes`, `buildGround`
- **three@0.169.0** — WebGL viewport, `OrbitControls`, fly path along `city.layout.roads` centre-line samples
- Mesh toggles use real citygen road mesh slots (`paint`, `walk`, `concrete`), not custom hiding
- No runtime network calls (no API keys, no CDN assets)

## Package provenance

- Installed from the public npm registry: `citygen@0.1.0` (published **2026-11-25T20:18:29.544Z**)
- Peer: `three>=0.160.0`; this app pins **three@0.169.0** (also used in `inkworks-drafting-lab`)
- Age evidence: see `dependency-evidence.json` and exact versions in `package.json` / `bun.lock`

## Credits

- Upstream: [github.com/hxtnv/citygen](https://github.com/hxtnv/citygen)
- Live demo: [hxtnv.github.io/citygen](https://hxtnv.github.io/citygen/)
- Launch: [X post](https://x.com/hxtnv44/status/2125687731535622460)

MIT notices: `THIRD_PARTY_LICENSES.md`