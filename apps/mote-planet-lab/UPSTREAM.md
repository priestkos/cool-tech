# Upstream vendoring: mote

| Field | Value |
| --- | --- |
| Repository | https://github.com/3merillon/mote |
| Commit | `30d4bf3f0c1a02922ed5a49c8003cacb84ddb804` |
| Committer date (UTC) | `2026-12-21T14:12:43Z` |
| Committer date (IST) | 2026-12-21 19:42:43 IST |
| License | MIT (`LICENSE`); upscaler from @pmndrs/upscaler and AMD FidelityFX Super Resolution — see `src/gpu/LICENSE-pmndrs-upscaler.txt` |
| npm package | none (`private` upstream) |

## Age check at build time (2026-12-25T08:38Z UTC)

- Pin commit is **>72 h** old.
- `main` HEAD at fetch (`3e4bf52c`, 2026-12-24) is newer; commits after the pin (from `2026-12-22T20:28:25Z`) are **<72 h** at build time — pin unchanged.
- No cherry-picks of later 32-bit atomics fallback.

## Build tooling

| Tool | Version |
| --- | --- |
| Bun | 1.4.3 |
| Vite (dev) | 8.4.5 |
| TypeScript (dev) | 5.8.3 |
| @webgpu/types | 0.1.74 |
| @types/node | 24.19.5 |

Commands:

```bash
cd apps/mote-planet-lab && bun install && bun audit && bun run build && bun run build -- --base=/apps/mote-planet-lab/
```

Production bundle: **61** Vite modules (37 `*.wgsl` files kept; check/bench shaders removed). Dist JS ≈ 312 KB (gzip ≈ 103 KB).

## Kept files (runtime import graph)

From `index.html` → `src/main.ts` → GPU/world/scene modules and `import.meta.glob('../shaders/*.wgsl')` for production shaders only:

- Root: `index.html`, `LICENSE`, `package.json`, `tsconfig.json`, `vite.config.ts`, `bunfig.toml`, `bun.lock`
- `public/`: `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`
- `src/`: `main.ts`, `camera.ts`, `loading.ts`, `panel.ts`, `steady.ts`, `lab.ts`, `lab.css` (lab-only)
- `src/gpu/`: `air.ts`, `charts.ts`, `device.ts`, `frame.ts`, `governor.ts`, `layout.ts`, `programs.ts`, `timing.ts`, `upscaler.ts`, `LICENSE-pmndrs-upscaler.txt`
- `src/scene/`: `marbles.ts`, `scene.ts`
- `src/world/`: `day.ts`, `ground.ts`, `walker.ts`
- `src/shaders/`: `air`, `air-tables`, `chart`, `chart-cut`, `chart-splat`, `chart-sun`, `chart-top`, `choose`, `common`, `cut`, `dome`, `emit`, `feet`, `field`, `filter`, `forest`, `gather`, `haze`, `hull`, `light`, `marbles`, `march`, `pops`, `present`, `refine`, `shade`, `sharpen`, `show`, `skin`, `sky`, `splat`, `stones`, `sun`, `tone`, `upscale`, `upscale-record`, `wide`

Lab additions: `src/lab.ts`, `src/lab.css`, `scripts/*`, `docs/*`, `README.md`, `PLAN.md`, `UPSTREAM.md`, `lockfile-age-audit.json`.

## Pruned (not vendored)

| Path | Reason |
| --- | --- |
| `src/check/**`, `check.html` | Test page; not in production graph |
| `src/bench/**`, `bench.html` | Benchmark page |
| `scripts/**` (upstream) | Node shot/serve utilities |
| `docs/**`, `assets/**` (upstream README media) | Not loaded at runtime |
| `check-*.wgsl`, `bench-rays.wgsl` | Check/bench-only shaders |
| `public/og.jpg`, `robots.txt`, `sitemap.xml` | og uses absolute mote.gs URL; not needed |
| `AGENTS.md`, `CLAUDE.md`, upstream `README.md`, `vercel.json`, `package-lock.json` | Repo/docs/deploy metadata |

## Vendored patches (cool-tech)

| Location | Change | Reason |
| --- | --- | --- |
| `src/main.ts` | `lever()` uses `ReadonlySet<LeverKey>` before assigning `look[name]` | CodeQL `js/prototype-polluting-assignment` |
| `index.html` | Title/meta for lab; load `src/lab.ts` | Lab chrome only |
| — | `src/lab.ts` / `src/lab.css` | New lab strip + GPU banner (`createElement` / `textContent` only) |

No engine shader changes; no 32-bit atomics backport.

## Software GPU result (this VM)

Chrome headless + SwiftShader: missing `atomic-vec2u-min-max`, `texture-formats-tier1`. Planet does not render. See `docs/SOFTWARE_GPU.md` and `docs/webgpu-probe.json`.

## CodeQL notes

- No `innerHTML` / `Math.random()` in kept upstream `src/` or `index.html`.
- `layout.ts` / `charts.ts` build `RegExp` from fixed struct names at runtime (upstream); unchanged.
- Pruned `check.ts` / `bench.ts` exposed `error.stack` — not shipped.