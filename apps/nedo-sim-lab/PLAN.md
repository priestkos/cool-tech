# NeDO Sim Lab — plan

## Goal

Static Vite lab wrapping the real NeDO-Web-Sim Atelier and Gelée example scenes (pinned 0.1.0 / commit 0f97986) with scene switching, collider toggles, precision rebuild, capability probe, and ms/frame telemetry.

## MVP (in)

- Vendored upstream `src/`, examples, weights under `vendor/NeDO-Web-Sim/`.
- Both upstream scenes with original HUD controls and grab interaction.
- Lab chrome: scene tabs, WebGPU/f16 badge, precision selector, collider checklist, ms+fps stats.
- Unit tests for lab-only logic; typecheck, build, lockfile age audit.
- Screenshot + video under `docs/`.

## Out of scope

- New physics/solver code, newer npm versions, CDN weights, deploy index script changes (static app).

## Stack

- Bun + Vite 8 + React 19 + shadcn/minimal Tailwind for lab chrome only; Three.js 0.187.0 + vendored NeDO sources for simulation.

## Tasks

1. Vendor upstream at pinned commit; document in `UPSTREAM.md`.
2. Adapt example runners to mount in lab host + accept `precision` / `backend`.
3. Build React shell and wire dispose/rebuild on scene or precision change.
4. Tests, audit script, evidence capture, tracking JSON, PR.