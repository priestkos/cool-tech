# OpenPiano Lab

Static demo of [OpenPiano](https://github.com/qiao/openpiano) at commit `fd63b7a`: WebGL upright piano, biomechanical hands, eight curated classical MIDIs, and local MIDI file upload. See [UPSTREAM.md](./UPSTREAM.md).

## Run

```bash
cd apps/openpiano-lab
bun install
bun run dev
```

Dev binds `127.0.0.1`. Vite `base` is `/`.

```bash
bun run typecheck
bun test
bun run build
bun run build:subpath
bun run preview
bun run smoke
bun run audit:lockfile
```

`build` is `tsc -p tsconfig.json --noEmit && vite build`. `build:subpath` passes `--base=/apps/openpiano-lab/`. The site build uses `bun run build -- --base=/apps/openpiano-lab/` because `vite build` is the last step. Music and stage URLs use `import.meta.env.BASE_URL`.

`postinstall` patches three's UUID helper to `crypto.getRandomValues`.

## Audio and MIDI

Playback uses a Web Audio synthesizer (`USE_SYNTH_BANK`). The upstream Salamander FLAC bank is not bundled. `piano.unlock()` runs on start, so the first play needs a user gesture.

The eight pieces are `public/music/classics/*.mid`. **Open MIDI** loads a local `.mid` file. This lab does not call `requestMIDIAccess`.
