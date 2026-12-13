# Fabric Kit Material Lab — plan

## Goal

Static Vite gallery of real Fabric Kit components (vendored at `b90c00a`) with live toggles for fabric / dither / goo and knobs for cloth stiffness and dither palette tied to upstream engine parameters.

## MVP (in)

- Vendor `components/fabricui/`, `lib/fabricui/`, `styles/fabric.css`, upstream demos + docs entries.
- Grouped gallery (Inputs → Backgrounds) using official demos as previews.
- Material control rail: effect switches, stiffness (`ClothDrop.FOLD.followXY`), dither tokens (`--fabric-fold-shade`, `--fabric-weave`), `data-theme="light"`.
- Bun + Vite static build, unit tests, Playwright smoke at 1440×900 and 390×844.

## Out

- Copying the Next.js marketing/docs site.
- Live fabrickit.org registry installs or runtime network (map uses committed vector art).

## Stack

- Bun, Vite, React 19, TypeScript — matches monorepo lab pattern; three.js only for vendored ID card engine.