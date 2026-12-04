# Directed Ocean Lab

Interactive lab for the real [directed-ocean](https://github.com/directed-games/directed-ocean) FFT ocean simulation (MIT), vendored at commit `d667dafa296478fa00912642ff32e2e1ddb115b9`.

## Commands

```bash
cd apps/directed-ocean-lab
bun install
bun run dev
bun run test
bun run typecheck
bun run build
```

## What it shows

- Vendored upstream demo in an iframe (unmodified `vendor/directed-ocean/`)
- Sea-state presets that drive the real wind/fetch/wavelength controls
- View links for `?backend=webgl2` and `?hide=` combinations
- Live backend badge from `canvas.dataset.backend`
- Notes on cascades, buoyancy, and foam (from upstream README)

Upstream solver checks: open `/vendor/directed-ocean/tests/check.html` while `bun run dev` is running.

Independent demo — not affiliated with directed-games.