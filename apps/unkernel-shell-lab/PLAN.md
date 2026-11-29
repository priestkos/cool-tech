# Unkernel Shell Lab — plan

## Goal

Single-user browser lab on real `unkernel@0.2.0-261126-fd204d3`: boot Alpine in-tab, interactive pty, boot readout, fixtures, glimmer framebuffer, persistent IndexedDB disk, safe mode, optional worker.

## MVP

- Vite + React + shadcn: support check, boot controls, terminal, boot progress, fixtures, display canvas, disk reset/safe mode, About.
- Shared `lib/unkernel-lab.ts` for UI and Bun tests.
- Local `alpine.erofs` with Range-friendly serving; optional debian fetch at build.
- Bun tests: probeDistro, checkSupport, boot exec uname, zero external requests.
- Playwright smoke + PR screenshot/video.

## Out of scope

- Official unkernel desktop (Dock/Wayland), network eth0, API keys, newer unkernel pins.

## Stack

- Bun, Vite 8, React 19, shadcn, unkernel web SDK, `@xterm/xterm` for terminal UI.