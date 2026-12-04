# Recreate-AAA Replay Lab — PLAN

## Goal

Static browser lab around the real Recreate-AAA project (pinned `e3387c3`): side-by-side replay comparison, input timeline, per-frame fidelity from upstream `replay_fidelity` logic, and mocked offline pipeline stages on an original synthetic fixture.

## MVP (in scope)

- Vendored upstream: `SyncedComparison`, `replay_fidelity.py`, skill + README excerpt at `vendor/recreate-aaa/`
- TypeScript port of `replay_fidelity` scoring for drift panel and tests
- Synthetic fixture (webm pair + input JSON), no game assets or upstream footage
- Three.js recreation driven by the same input trace
- Mock pipeline stages (capture → analysis → build → compare → fix), clearly labeled
- Notes: splat GPU warning, non-commercial upstream note, Apache-2.0
- Unit tests: fixture loader, timeline, drift metrics; Playwright smoke + PR media

## Out of scope

- Live Recreate-AAA Python pipeline, Tripo/splat APIs, agent runtime, real gameplay footage

## Stack

| Piece | Rationale |
|-------|-----------|
| Bun + Vite + React 19 + TS | cool-tech lab standard |
| shadcn minimalist | Controls chrome |
| three@pinned | Browser recreation replay |
| Vendored upstream @ e3387c3 | Brief pin; real comparison UI + metric definition |

## Tasks

1. Vendor upstream, `UPSTREAM.md`, tracking JSON
2. Fixture generator + loader + timeline
3. Lab shell: comparison, scrubber, fidelity, pipeline mock, notes
4. Tests, lockfile audit, smoke, docs screenshot/video