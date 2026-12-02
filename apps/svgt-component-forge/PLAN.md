# Svgt Component Forge — plan

## Goal

Client-side lab that runs real `@svgt/core@0.1.0` to convert SVG input into framework components with live options and previews.

## Single-user MVP

- Paste/drop SVG + bundled samples
- All six frameworks from `FRAMEWORK_IDS`
- Real transform options (name, typescript, exportType, dimensions, expandProps, svgProps, preTransform)
- Live SVG preview + input/output byte sizes
- Invalid SVG error surface
- Unit tests hitting the real converter

**Out of scope:** CLI wrapper, server API, custom SVG optimizers.

## Tasks

1. Vite + React + shadcn shell (match excaliflow pins)
2. `forge` feature module wrapping `@svgt/core` + `@svgt/core/frameworks`
3. UI: input, options, framework tabs, code output, copy
4. Sample SVGs + validation helper
5. Tests, build, browser smoke, docs artifacts

## Stack

- Bun, Vite 8, React 19, TypeScript, Tailwind 4, shadcn base-mira — same as sibling labs
- Engine: `@svgt/core@0.1.0` only (no clean-room)

## Deferred

- PreTransform editor UI beyond a simple trim toggle
- Syntax highlighting themes beyond monospace block