# Puppet Theatre Lab

Static Vite lab around vendored [nqkane/puppet-theater](https://github.com/nqkane/puppet-theater) at commit `40c7488`. Explore mode drives the real Theatre API. Scene mode runs the real `play()` show runner. Pin, vendored paths, and prune list are in [UPSTREAM.md](./UPSTREAM.md).

## Run

```bash
cd apps/puppet-theater-lab
bun install
bun run dev
```

```bash
bun run typecheck
bun test src/lib
bun run build
bun run build -- --base=/apps/puppet-theater-lab/
bun run smoke
bun run capture:docs
bun run audit:lockfile
```

## What it does

- Six theatres: carnival, woodland, abyss, midnight, clockwork, frost
- Nine places plus a night toggle
- Four puppets: wanderer, usher, rook, pim
- Expressions, gestures, and loops from the upstream kit
- Scene mode plays `src/show/lab-scene.js` through `play()`

Vite aliases `three` and `@puppet-kit` to `vendor/puppet-theater/skills/puppet-theater/assets/`. The stage constructs `THREE.WebGLRenderer`. Sound is synthesized in the vendored `sound.js`; there are no audio files.

## Constraints

- The canvas needs a WebGL browser. `bun test` does not.
- Scene Play calls `sound.unlock()` before `begin(0)`. Explore mode starts with sound on and does not call `unlock()`.
- The lab is a static bundle. The site build uses `tsc -b && vite build` with `--base=/apps/puppet-theater-lab/`.
