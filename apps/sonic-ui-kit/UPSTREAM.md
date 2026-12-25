# React Bits Sound Lab upstream

## Source

- Repository: https://github.com/DavidHDev/react-bits (MIT)
- Pinned commit: [`7fe393495a743d9ffa48665818c5a60ff99b77bc`](https://github.com/DavidHDev/react-bits/tree/7fe393495a743d9ffa48665818c5a60ff99b77bc)

## Vendored layout (`src/components/sounds/`)

Synced from shadcn registry JSON at the pinned commit (`public/r/Sound*-TS.json`). Import graph only:

| File | Registry item |
|------|----------------|
| `react-bits-sound.ts` | `SoundEngine-TS` |
| `appear.ts` | `SoundAppear-TS` |
| `bitflip.ts` | `SoundBitflip-TS` |
| `boop.ts` | `SoundBoop-TS` |
| `check.ts` | `SoundCheck-TS` |
| `chime.ts` | `SoundChime-TS` |
| `corrupt.ts` | `SoundCorrupt-TS` |
| `cue.ts` | `SoundCue-TS` |
| `ding.ts` | `SoundDing-TS` |

No other upstream files are vendored.

## Refresh

Re-run registry extraction against the pinned `react-bits` tree when bumping the commit (same filenames as `bunx shadcn@latest add @react-bits/...`).