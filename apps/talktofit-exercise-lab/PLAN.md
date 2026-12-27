# TalktoFit 3D Exercises Lab — plan

## Goal

Ship a static WebGL lab that uses the real TalktoFit web player on a curated subset of exercises, with filters, mistake compare, and a workout queue.

## MVP (in scope)

- 24 curated exercises with muscle and equipment filters, search, male/female, orbit/zoom, speed slider, frame scrubber.
- Muscle isolation chips from catalog muscle shares.
- Spot-the-mistake mode (wrong vs correct at same frame).
- Mini workout queue with 20s rest between exercises.
- Pin upstream `v2.0.0` at `f28f0b3…`; vendored player + pruned `public/data/` under Pages 25 MiB per file.

## Out of scope

- Full 680-exercise catalog, native players, CLI tools, server APIs.

## Stack

- Bun + Vite 8.4.x + TypeScript; `three@0.188.0`; upstream player vendored under `vendor/player/`.