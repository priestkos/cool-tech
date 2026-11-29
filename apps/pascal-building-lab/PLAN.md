# Pascal Building Lab — Plan

## Goal

Local, offline browser lab on real `@pascal-app/core`, `@pascal-app/viewer`, and `@pascal-app/nodes` (renderPlugin only) for drawing walls, doors/windows with CSG, 2D/3D views, undo, IndexedDB, JSON/PNG export, and a sample house.

## Single-user MVP

In scope: grid wall drawing, door/window on selected wall, 2D plan + 3D orbit, temporal undo/redo, idb save/load, JSON import/export, PNG snapshot, load sample house, About, Bun tests, zero runtime network.

Out of scope: `@pascal-app/editor`, catalog GLBs, multiplayer, cloud sync.

## Tasks (vertical slices)

1. Scaffold Bun/Vite/React/shadcn with exact pinned deps and `configureViewer` offline URLs.
2. Bootstrap scene (`loadScene`, `loadPlugin(renderPlugin)`, Viewer + OrbitControls).
3. Tools: wall draw on grid, door/window placement, selection.
4. 2D plan canvas from scene graph; view switcher.
5. Undo/redo, persist (idb), JSON/PNG export, sample house builder.
6. Tests, README, THIRD_PARTY_LICENSES, tracking JSON, smoke + PR media.

## Stack

- Bun + Vite 8 + React 19 + TS + Tailwind/shadcn
- `@pascal-app/*@1.1.6`, three/r3f/drei peers
- idb-keyval for document persistence

## Deferred

Extra door/window types, zones UI polish, orthographic camera mode toggle.