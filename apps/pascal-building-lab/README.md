# Pascal Building Lab

Offline lab on the real [**@pascal-app/core**](https://www.npmjs.com/package/@pascal-app/core), [**@pascal-app/viewer**](https://www.npmjs.com/package/@pascal-app/viewer), and [**@pascal-app/nodes**](https://www.npmjs.com/package/@pascal-app/nodes) **1.1.6** packages (MIT, [pascalorg/editor](https://github.com/pascalorg/editor)). Uses **`renderPlugin` only** — **`@pascal-app/editor` is not installed or imported**. This cool-tech demo is independent and not official.

## Commands

```bash
cd apps/pascal-building-lab
bun install
bun run dev        # Vite dev server (default http://localhost:5173)
bun test
bun run typecheck
bun run build      # production bundle; largest chunks ~1.9 MB raw / ~606 kB gzip (see build log)
bun run preview
```

Requires a **WebGPU**-capable browser (Chrome recommended) for the 3D viewer.

## Architecture

- **Vite + React 19 + shadcn/ui** host: 2D plan grid (walls, doors, windows), 3D orbit via `@pascal-app/viewer` + `OrbitControls`.
- **Scene** — `useScene` with `loadScene()`, `WallNode` / `DoorNode` / `WindowNode.parse`, `createNode`, temporal undo/redo, `getSceneDocument` / `applySceneSnapshot`.
- **Offline** — `configureViewer` with unused local base URLs; no CDN GLBs, no viewer SFX/icon widgets that fetch.
- **Persistence** — `idb-keyval` for documents; JSON import/export; PNG via `createPlainSnapshotPipeline`.

## Packages (exact pins)

| Package | Version | Published (UTC) |
|---------|---------|-----------------|
| @pascal-app/core | 1.1.6 | 2026-11-17T18:56:43.382Z |
| @pascal-app/viewer | 1.1.6 | 2026-11-17T18:56:56.178Z |
| @pascal-app/nodes | 1.1.6 | 2026-11-17T18:57:37.927Z |
| react / react-dom | 19.3.1 | 2026-10-14 |
| three | 0.187.0 | 2026-10-30T08:09:24.504Z |
| @react-three/fiber | 9.8.2 | 2026-10-14T20:48:26.872Z |
| @react-three/drei | 10.7.9 | 2026-09-25T15:34:13.763Z |
| lucide-react | 1.81.0 | 2026-11-26T06:17:21.032Z |

Age cutoff (build − 72h): **2026-11-26T08:10:18Z**. Every entry in `bun.lock` was resolved with `bunfig.toml` `minimumReleaseAge = 259200` (3 days).

## Credits

- Upstream: https://github.com/pascalorg/editor  
- Live editor (not loaded at runtime): https://editor.pascal.app  
- Source post (aggregator, not from the project): https://x.com/Aurex_Labs23/status/2126327339646935095  

See `THIRD_PARTY_LICENSES.md` and the in-app **About** panel.