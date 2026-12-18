# OpenPiano Lab — plan

## Goal

Static browser lab showcasing real vendored OpenPiano (`fd63b7a`) 3D upright piano, biomechanical hands, curated classical MIDI, and custom upload — with Web Audio synthesizer fallback (no 279 MB Salamander bank).

## MVP (in)

- Vendored `@openpiano/{score,fingering,motion,stage,audio}` from commit `fd63b7a01c65d2092565641944ad454b2d78f7a4`; synth patch in `audio` bank (no `grand/` FLAC).
- Eight curated `classics/*.mid`, `public/stage/` assets, `vite@8.4.4`, 72h dependency rule, `UPSTREAM.md`, lockfile audit.
- Adapted upstream player UI: transport, cameras, hands, volume, speed 0.5×–1.5×, library, MIDI drop, fingering/active-note readout, restart.
- Dual build `/` and `--base=/apps/openpiano-lab/`; unit tests; software-GPU capture script; tracking JSON.

## Out

- MCP/agent, export/video, Vercel analytics, full 332-piece catalogue, Salamander FLAC bank, root index changes.

## Stack

Bun, Vite 8.4.4, TypeScript 7, Three.js 0.187.0 (npm), Lucide 1.92.0 — upstream web shell (no React).

## Tasks

1. Vendor packages + public assets + compliance files.
2. Lab `main.ts` / `index.html` / synth + crypto patches.
3. Tests + smoke capture with luminance verification.
4. PR screenshot + video.