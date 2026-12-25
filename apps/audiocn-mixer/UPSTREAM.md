# audiocn/ui upstream vendoring

| Field | Value |
| --- | --- |
| Repository | https://github.com/audiocn/ui |
| Commit | `92aabca7b23bb3f44edb276080dbbf9e9874e948` |
| Commit time (UTC) | `2026-12-17T14:47:38Z` |
| License | MIT |

Registry built with `npx shadcn@4.22.1 build registry.json --output /tmp/audiocn-r` at the pinned commit, then materialized with `node scripts/vendor-from-registry.mjs` and pruned with `scripts/prune-vendored-import-graph.mjs` (see `scripts/apply-upstream-registry.mjs`).

## Kept (import graph from `src/main.tsx`)

- **Components** (`src/components/ui/`): `mixer`, `channel-strip`, `fader`, `level-meter`, `lcd-display`, `lcd-meter`, `channel-toggle`, `pan-control`, `db-readout`, `clip-indicator`, `db-scale`, plus shadcn primitives used by the demo (`badge`, `button`, `card`, `slider`, `switch`, `sonner`).
- **Hooks** (`src/hooks/`): `use-audio-context`, `use-audio-config`, `use-frame-source`, `use-clip-hold`, `use-reduced-motion`, `use-visibility`, `use-audio-analyser`, `use-microphone`, `use-mixer`, `use-web-audio-mixer`, and app wiring in `MixerBoard.tsx` / `ChannelStripRow.tsx`.
- **Core** (`src/lib/audio/*`): full `@audiocn/core` closure installed by registry.

No extra audiocn registry items (e.g. `soundboard`, `waveform`, `knob`) are committed. Pruned unreachable modules: `bar-levels`, `click`, `history-playback`, `time`, `wave-line`, and unused shadcn `sonner` toast shell.

## Patches on vendored code

| File | Change | Reason |
| --- | --- | --- |
| *(none)* | — | Upstream sources applied as registry output; demo-only audio in `src/lib/drum-loop.ts` uses `Math.random()` for synthesis noise (not security-sensitive). |

## Verification

- `bun audit`: 0 advisories (see `lockfile-age-audit.json`).
- `bun run build`: production bundle; largest `dist/` asset &lt; 25 MiB.