# Neural Clouds Lab

Static Vite demo wrapping [Neural Clouds](https://github.com/kylemcdonald/neural-clouds) — a WebGL&nbsp;2 flight through cumulus volumes where a small neural net approximates multiple scattering after the first sunlight bounce.

```bash
cd apps/neural-clouds-lab
bun install
bun run dev
```

- `bun run build` — production bundle (`base: './'`, volumes in `public/volumes/`)
- `bun test` — flight metadata and preset guards
- `bun run audit:lockfile` — refresh `lockfile-age-audit.json`
- `bun run verify:software-gpu` — headless SwiftShader WebGL2 capture (after `bun run build`)

## Controls

- **Timeline** — scrub the 30 s upstream camera tour; play, pause, loop, or replay from the start.
- **Lighting** — tour mode (auto wipe at ~12 s), full neural, or direct-only; split slider for live direct vs learned comparison.
- **Sun presets** — jump to dawn, scatter, high-sun, and sunset staging times on the flight path.

Volumes ship from upstream release **v1.0.0** (`neural-clouds-assets.zip`). See `UPSTREAM.md` for the pinned commit and vendored file list.

Software-GPU verification uses Chromium with `--use-angle=swiftshader` (same pattern as other WebGL labs in this repo). An all-black canvas fails the check.