# Upstream: ImmersiveMap Web

| Field | Value |
| --- | --- |
| Repository | https://github.com/artembobkin/ImmersiveMapWeb |
| Live demo | https://artembobkin.github.io/ImmersiveMapWeb/ |
| npm package | `@artembobkin/immersive-map@0.7.0` |
| npm publish (UTC) | 2026-12-09T13:22:08.729Z |
| License | MIT |

This lab imports the published npm package only — no vendored renderer reimplementation.

## Map data

- **Default (browser):** hosted public PMTiles / tile URLs from the engine (`ImmersiveMap.create` with default settings). No API key.
- **Offline / deterministic CI:** point `ImmersiveMapSettings.tileArchive(yourOrigin + '/planet.pmtiles')` at a self-hosted PMTiles file (HTTP range requests). This lab uses hosted tiles so Cloudflare Pages previews work without bundling planet archives.

## Verification GPU

Headless screenshots and video use Chromium with Lavapipe-style software WebGPU (`--enable-unsafe-webgpu --ignore-gpu-blocklist --enable-gpu`). Do **not** use `--use-angle=swiftshader` here — it has produced all-black frames.