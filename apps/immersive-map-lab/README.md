# ImmersiveMap Web Lab

Static Vite lab for [`@artembobkin/immersive-map@0.7.0`](https://www.npmjs.com/package/@artembobkin/immersive-map): WebGPU globe and flat map, fly-to presets, terrain and building toggles, a GeoJSON overlay, and decluttered pins. This lab imports the published package only. Pin and tile notes are in `UPSTREAM.md`.

## Run

```bash
cd apps/immersive-map-lab
bun install
bun run dev
```

The map stays disabled until `navigator.gpu` returns an adapter. Use Chrome, Edge, or Safari 18+. The status badge shows the adapter name when one is available.

## Tiles

The default `ImmersiveMap.create` settings use the package's hosted public PMTiles. There is no API key. For an offline or deterministic run, point `ImmersiveMapSettings.tileArchive` at a self-hosted `planet.pmtiles` that accepts HTTP range requests. This lab does not bundle that archive.

Headless captures in this repo use software WebGPU (`--enable-unsafe-webgpu --ignore-gpu-blocklist --enable-gpu`). `--use-angle=swiftshader` has produced all-black frames here.

## Scripts

- `bun test` — presets, GeoJSON, pins, capability helpers
- `bun run typecheck`
- `bun run build` — static site; tiles are still fetched at runtime
- `bun run smoke`
- `bun run audit:lockfile`
