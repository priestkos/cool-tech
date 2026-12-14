# Recreate-AAA Replay Lab

Static browser lab for [Recreate-AAA](https://github.com/Recreate-AAA/Recreate-AAA) (Apache-2.0, pinned `e3387c3`). Uses the real dashboard `SyncedComparison` component and upstream replay fidelity definitions on an **original synthetic fixture** (no game footage or showcase assets).

## Run

```bash
cd apps/recreate-aaa-replay-lab
bun install
bun run dev
```

```bash
bun run build          # regenerates fixture media, typecheck, Vite build
bun run test
bun run typecheck
bun run smoke          # Playwright @ 1440×900 and 390×844 (preview server)
bun run audit:lockfile
```

## What you get

- Side-by-side ground-truth vs candidate replay (`SyncedComparison` from upstream frontend)
- Input timeline scrubber driving videos and a small Three.js recreation
- Per-frame drift/fidelity panel (`replay_fidelity` metric port)
- Mocked offline pipeline stages (capture → fix); Tripo and splat marked **MOCK**
- README notes: splat GPU cost, non-commercial upstream

## Pages

`bun run build` runs `fixtures:media` before `tsc` and Vite. That script calls `ffmpeg` and writes `public/fixtures/lab-fixture.json`, `reference.webm`, and `candidate.webm`. `scripts/build-site.sh` runs the same script. Without `ffmpeg` on `PATH` this app fails and the previous `site-dist` is left in place.

## Upstream vendoring

See `UPSTREAM.md` and `vendor/recreate-aaa/`.

Unofficial community demo; not affiliated with Recreate-AAA.