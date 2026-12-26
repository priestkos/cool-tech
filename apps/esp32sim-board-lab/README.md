# esp32sim Board Lab

Browser workbench for the real [esp32sim](https://github.com/mikroverk/esp32sim) **v0.4.0** WebAssembly emulator: boot MIT/open firmware, watch UART boot logs, drive the virtual ST7789 panel and WS2812 LED, and inspect live GPIO input masks from the emulator protocol.

## Run locally

```bash
cd apps/esp32sim-board-lab
bun install
bun run dev
```

Production build (Cloudflare Pages):

```bash
bun run build
bun run preview
```

## Features

- **WASM runtime** — prebuilt `esp32sim.wasm` from upstream tag `v0.4.0`.
- **Presets** — ESP32-S3 `hello_world`, ESP32-C3 hello, ESP32-C6 energy scanner (LCD + LED).
- **Controls** — Play, Pause, Reset, emulation speed, optional `.bin` upload.
- **Panels** — serial console with filter/TX, GPIO grid + timeline, canvas LCD.

See `UPSTREAM.md` for the Rust build recipe and vendored file list.