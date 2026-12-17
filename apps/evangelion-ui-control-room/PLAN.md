# Evangelion UI Control Room — plan

## Goal

Static Vite + React NERV control-room demo using vendored **Evangelion UI** registry snapshot (`eva-all` SHA `ecdfbcb7…`) with mock telemetry, alarm flows, theme switching, and a primitive gallery.

## MVP

- Vendor pinned registry JSON (hash-verified) under `vendor/evangelion/`; no `eva-post`.
- `EvaShell` with Original / Modern / Mono themes; local `@fontsource` + Geist faces (no CDN).
- Dashboard: meters, level bars, waveform, sync scope/plot/strips, stat tiles, status plate, countdown digits, topo map (WebGL), emergency + alert flash.
- Unit tests for theme, alarm, telemetry; Playwright smoke + `docs/` capture.

## Stack

Bun, Vite 8.4.2, React 19.3.1, `@ui-sdk/react@0.1.0-beta.24`, `@xyflow/react@13.1.0`, `three@0.187.0` (UUID patch), Tailwind lab chrome.

## Deferred

`eva-post` WebGPU pass, live MAGI flow intrusion animation, full 47-primitive docs scrape, deploy tuning.