# Forma Pipe Lab

Browser demo for [Forma](https://github.com/wrong-nebula/forma) using the real **`forma-3d@0.4.2`** WebAssembly library (GPL-3.0). Edit Forma-Pipe scripts, scrub pipeline stages, highlight semantic face selectors, preview in three.js beside Forma's CPU four-view render, and export meshes.

## License notice

This app bundles Forma's engine via the `forma-3d` npm package. See [`LICENSE-forma`](./LICENSE-forma) for the upstream GPL-3.0-or-later text. Lab-specific UI code in `src/` is part of the cool-tech monorepo demo collection.

## Run

```bash
cd apps/forma-pipe-lab
bun install
bun run dev
```

```bash
bun run typecheck
bun test
bun run build
bun run audit:lockfile   # writes lockfile-age-audit.json (needs network once)
```

WASM is loaded from the installed package at eval time; no API keys or runtime network calls during normal lab use.

## Features

- Presets: mug, mounting bracket, beveled enclosure (from Forma recipes)
- Live strict eval, watertight / mesh stats, bbox
- Face highlight via `mat(..., faces=<selector>)`
- Pipeline scrubber replays `|` ops on the final part
- Downloads: GLB, STL, 3MF, STEP (faceted WASM exporter)

Upstream pin and commit are documented in [`UPSTREAM.md`](./UPSTREAM.md).