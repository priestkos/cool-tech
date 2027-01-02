# UFO Lenses Lab — plan

## Goal

Static WebGL2 demo of **ufo-lenses@0.1.1** vintage lens bokeh: scene depth, lens picker, focus/aperture, split compare, click-to-focus.

## Single-user MVP

- React Three Fiber scene with emissive subjects and point lights at multiple depths.
- Six lens profiles (`summicron`, `sonnar`, `takumar`, `planar`, `sekor`, `zuiko`).
- Focus distance and ƒ-number sliders.
- Built-in `compareAt` split: optical bokeh (left) vs disk blur (right).
- Click mesh → set axial focus in metres.
- Relative `base: './'` build for Cloudflare Pages.

**Out of scope:** grain animation, backdrop/foreground layers, server APIs, deploying.

## Stack

- Bun + Vite 8.3.7 + React 19 + R3F 9 + drei 10 + three 0.187.0 + ufo-lenses 0.1.1 + shadcn (minimal).
- Playwright + SwiftShader for verification captures only.

## Tasks

1. Scaffold app under `apps/ufo-lenses-lab/` with pinned lockfile and audits.
2. Scene + `<Lens />` from `ufo-lenses/r3f` with compare divider.
3. Control panel (lens, focus, ƒ, hints).
4. Click-to-focus raycast helper + unit test.
5. `tracking/ufo-lenses-lab.json`, catalog entry, software-GPU capture script.
6. Production build, `bun test`, `bun audit`, make-index test.

## Deferred

- Animating focus pulls, patent links UI, mobile-specific layout polish.