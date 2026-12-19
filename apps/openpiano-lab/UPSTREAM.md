# Upstream: OpenPiano

| Field | Value |
| --- | --- |
| Repository | https://github.com/qiao/openpiano |
| Commit | `fd63b7a01c65d2092565641944ad454b2d78f7a4` |
| Commit time | `2026-12-15T22:36:03Z` |
| License | MIT |

## Third-party asset licences (from upstream `NOTICE`)

- `public/stage/hand.dat` — CC0 1.0
- `public/music/classics/*.mid` — CC BY-SA 3.0 DE (Bernd Krueger / piano-midi.de); see `public/licenses/piano-midi.txt`
- Upstream Salamander Grand FLAC bank (`public/music/grand/`) — **not bundled** in this lab; replaced by Web Audio synthesizer fallback

## Lab patches (relative to `fd63b7a`)

| Area | Change |
| --- | --- |
| `vendor/openpiano/audio/src/bank.ts` | `USE_SYNTH_BANK = true`; decode via `synth-sample.ts` instead of fetching FLAC |
| `vendor/openpiano/audio/src/synth-sample.ts` | **New** — additive synthesis piano samples for browser playback |
| `vendor/openpiano/score/src/catalogue/classics.json` | Trimmed to eight bundled pieces |
| `vendor/openpiano/score/src/catalogue/index.ts` | `popular` list trimmed; `firstPiece()` uses `crypto.getRandomValues`; `findPieceFromLocation()` respects Vite `BASE_URL` |
| `src/**` | Adapted from `apps/web` (agent/MCP/export/video removed; note readout + restart added) |
| `three@0.187.0` (npm) | Upstream already uses `crypto.getRandomValues` in `generateUUID`; no patch applied |

## Vendored source files (import graph)

Pruned from upstream `score` (not used by MIDI-only lab): `abc/compile.ts`, `midi/write.ts`, `theory.ts`.

```
vendor/openpiano/audio/ (src + synth-sample.ts)
vendor/openpiano/fingering/src/
vendor/openpiano/motion/src/
vendor/openpiano/score/src/ (types, midi/parse, catalogue only)
vendor/openpiano/stage/src/
src/ (player shell from apps/web)
```

## Bundled static assets

- `public/stage/**` (meshes, textures, `hand.dat`, `piano.dat`)
- `public/music/classics/{015,029,041,088,103,141,192,231}.mid`
- `public/licenses/piano-midi.txt`, `public/licenses/stage-credits.txt`