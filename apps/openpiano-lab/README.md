# OpenPiano Lab

Static demo of [OpenPiano](https://github.com/qiao/openpiano) (`fd63b7a`): WebGL upright piano, biomechanical hands, eight curated classical MIDIs, and local MIDI upload.

```bash
cd apps/openpiano-lab
bun install
bun run dev
```

Builds:

```bash
bun run build
bun run build:subpath
```

Uses a Web Audio synthesizer fallback instead of the upstream Salamander FLAC bank. See `UPSTREAM.md`.