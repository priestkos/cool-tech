# Glisse Glass Lab

Browser lab for the published [`glisse@1.0.0`](https://www.npmjs.com/package/glisse/v/1.0.0) package (MIT, Kelvin Zhang). Uses real imports from `glisse` and `glisse/styles.css` — no clean-room reimplementation.

## Run

```bash
cd apps/glisse-glass-lab
bun install
bun run dev
```

Open the URL Vite prints (default port 5173).

## Scripts

- `bun run dev` — Vite dev server
- `bun run build` — typecheck + production static build
- `bun run test` — component smoke tests (happy-dom)
- `bun run typecheck`

## Pin policy

- Engine: `glisse` exactly `1.0.0`
- `bunfig.toml` enforces `minimumReleaseAge = 259200` (72h) on install

## What’s inside

- Gallery of all 23 public Glisse components
- Four-way glass style switcher (regular / clear × interactive)
- Backdrop picker (bundled photo + CSS gradients)
- Settings-screen mock
- Live FPS readout (`requestAnimationFrame`)

Static-hostable: client-only Vite build, no runtime network calls.