# Swash Beach Lab — plan

## Goal

Ship the real [Zicore/swash](https://github.com/Zicore/swash) beach simulation (commit `339d120`) as a self-contained static Vite lab under `apps/swash-beach-lab/`, with cool-tech chrome, dependency compliance, and software-WebGPU capture evidence.

## MVP scope

- Vendored upstream `src/`, runtime `public/assets/`, `LICENSE`, `CREDITS.md`.
- Bun + exact npm pins (`three@0.187.0`, `vite@8.4.4`, Rapier `0.21.0`), `bun.lock`, age audit.
- Static build at `/` and `--base=/apps/swash-beach-lab/`.
- Small DOM-safe lab banner; default `?lang=en`.
- Desktop/mobile screenshots + WebM on software WebGPU.

## Out of scope

- `lab/**`, `tools/**`, upstream docs/README, asset-pipeline packages.
- Merge, deploy, server backend.

## Tasks

1. Pin upstream at `339d120`; pull real LFS binaries into `public/`.
2. Prune non-import-graph paths; add `UPSTREAM.md` + tracking JSON.
3. `bun install`, typecheck, dual build, `bun audit` + lockfile age script.
4. Software-GPU captures to `docs/` and `/opt/cursor/artifacts/`.
5. PR with screenshot + video; wait for CI/CodeQL.

## Stack

- **Vite 8.4.4** — matches upstream static `base: './'` build.
- **three 0.187.0 + WebGPU** — upstream renderer path.
- **Rapier 0.21.0** — physics WASM.
- **Playwright** — software WebGPU captures only in dev scripts.