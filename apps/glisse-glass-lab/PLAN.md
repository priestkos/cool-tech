# Glisse Glass Lab — Plan

## Goal

Client-side lab showcasing all 23 Glisse `1.0.0` components with live glass variants, backdrop picker, settings mock, and FPS readout over user-selectable backdrops.

## MVP scope

- Bun + Vite + React + shadcn shell; exact `glisse@1.0.0` + `import "glisse/styles.css"`
- Component gallery (all public exports)
- Four-way glass style switcher (regular/clear × interactive)
- Bundled photo + gradient backdrops (original, not upstream wallpapers)
- Settings panel mock using real Glisse controls
- Live FPS counter
- Unit tests: Glass variants, Switch, Button, Slider
- `tracking/glisse-glass-lab.json` + docs artifacts

## Out of scope

- Clean-room glass CSS, forked shaders, or Window component
- glisse 1.0.1 / 1.0.2 / 0.6.0

## Stack

Same pins as `svgt-component-forge` + `glisse` exactly `1.0.0`.

## Tasks

1. Scaffold + lockfile with 72h rule
2. Gallery + glass switcher + backdrops + settings + FPS
3. Tests, build, browser smoke, PR media