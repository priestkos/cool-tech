# esp32sim Board Lab — plan

## Goal

Ship a static Cloudflare Pages workbench that runs the real **esp32sim v0.4.0** WASM emulator with UART console, virtual LCD/LEDs, and GPIO trace.

## MVP scope

- Vite + React + TypeScript UI with Play/Pause/Reset/Speed.
- Vendored `esp32sim.wasm`, worker glue, and three firmware presets (`hello`, `c3-hello`, `c6-energy-scan`).
- Optional local `.bin` upload (boot app directly).
- Unit smoke tests + Playwright verification capture.

## Out of scope

- Native CLI/WebSocket path, network multi-mote demos, Linux GPL image, audio I2S monitoring.

## Stack

- Bun, Vite 8 (`base: "./"`), React 19, Tailwind 4.
- esp32sim `web/wasm` worker protocol (v0.4.0), minimal local patches documented in `UPSTREAM.md`.

## Deferred

- xterm.js VT100 tab, full board asset skins from upstream `run.html`.