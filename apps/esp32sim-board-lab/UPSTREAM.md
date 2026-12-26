# Upstream pin: esp32sim v0.4.0

| Field | Value |
| --- | --- |
| Repository | https://github.com/mikroverk/esp32sim |
| Tag | `v0.4.0` |
| Commit | `357b0e542dfe97d4c62ec4a15c01c4969164448c` |
| License | MIT |
| Source post | https://x.com/ahm3dhub/status/2136220882360221774 |

## WASM build (reproducible)

Built on the Cloud Agent VM (2026-12-26):

```bash
git clone --branch v0.4.0 --depth 1 https://github.com/mikroverk/esp32sim.git
cd esp32sim
rustup target add wasm32-unknown-unknown
# rustc 1.101.0 (stable 2026-12-22) via rustup
./tools/wasm-build.sh
# → web/wasm/esp32sim.wasm
```

Versions used:

- `rustc 1.101.0 (4fe83d837 2026-12-22)`
- `wasm32-unknown-unknown` std from the same toolchain
- No `WASM_OPT=1` (matches upstream default)

## Vendored into this app (import/runtime graph only)

Under `public/wasm/`:

- `esp32sim.wasm` — release artifact from `tools/wasm-build.sh`
- `worker.js`, `jit.mjs`, `pacing.mjs`, `experiments.mjs` — from `web/wasm/` at v0.4.0

Under `public/wasm/fw/`:

- Mask ROM ELFs: `esp32s3_rev0_rom.elf`, `esp32c3_rev3_rom.elf`, `esp32c6_rev0_rom.elf` (via `tools/fetch-rom-elfs.sh`)
- Manifests: `hello.json`, `c3-hello.json`, `c6-energy-scan.json`, `presets.json`
- Firmware binaries in `public/wasm/fw/public/` referenced by those manifests (committed upstream at v0.4.0)

## Local patches to vendored JS

`public/wasm/worker.js` (documented deviations):

1. **Pause / resume / speed** — `op: 'pause'`, `op: 'resume'`, `op: 'set-speed'` for the Board Lab transport bar; pause state resets on `create`/`start`; wall clock is rebased on resume and on speed changes (using the previous pace factor, skipped while paused); `create`/`load` echo optional `bootId` for stale-reply filtering.
2. **CodeQL hygiene** — worker catch handler logs `err.message` only (no stack traces to the page).

No Rust source changes; emulator behavior matches upstream v0.4.0.