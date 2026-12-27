# TalktoFit 3D Exercises Lab

Static WebGL lab built on the real [talktofit-3d-exercises](https://github.com/cihataykas/talktofit-3d-exercises) web player (MIT, pinned at `v2.0.0`). This is an independent cool-tech demo, not official TalktoFit product artwork.

## Run locally

```bash
cd apps/talktofit-exercise-lab
bun install
bun run sync    # optional: re-copy vendor player + curated data from upstream pin
bun run dev
```

```bash
bun run build
bun run preview
```

## Features

- 24 curated exercises with search, muscle group and equipment filters.
- Male/female body, orbit/zoom, speed slider, frame scrubber.
- Muscle isolation chips from catalog muscle shares.
- Spot-the-mistake compare (wrong vs correct at the same frame).
- Workout queue with 20s rest between exercises.

## Verification

```bash
bun run verify:gpu
```

Uses headless Chromium with SwiftShader ANGLE (`scripts/software-gpu-verify.mjs`).

See `UPSTREAM.md`, `lockfile-age-audit.json`, and `vendor/licenses/gym3d-MIT.txt`.