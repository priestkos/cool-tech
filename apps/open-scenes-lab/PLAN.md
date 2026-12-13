# Open Scenes Lab — plan

**Goal:** Self-contained cool-tech lab around vendored Open Scenes (pinned commit `d02d4e1`) with scene picker, weather/light controls, fly-through hooks, GPU badge, and HD/mobile quality — served by the real `director.mjs` with no API keys.

## MVP (in)

- Vendored `web/`, `server/director.mjs`, `LICENSE`, scenes `02a-night-laundry` + `01c-dusk-corner`.
- `bun run dev`: Node director + Vite lab shell; viewer in iframe (`embed=1`) with upstream `is:cmd` / telemetry bridge.
- Lab UI: scene registry, weather toggles, wall-light patch via director debug API, orbit/fly-through triggers, WebGPU/WebGL2 badge, CAM/HD switch.
- Unit tests (registry, viewer URL, weather state, director path guard); `make-index` pending entry.
- Software-GPU smoke captures under `docs/`.

## Out

- Scene 03 / harness / deploy / fetch_assets scripts.
- Cloudflare static deploy of the 3D runtime.

## Stack

- Bun + Vite 8 + React 19 + Tailwind 4 + shadcn minimal — lab chrome only; 3D is upstream viewer.

## Tasks

1. Vendor upstream + `UPSTREAM.md` / tracking JSON.
2. Dev orchestration + Vite proxy to director.
3. React lab shell + iframe bridge.
4. Tests + lockfile age audit + browser smoke with luminance check.
5. PR artifacts (screenshot + video).