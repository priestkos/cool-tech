# Procedural Gems Lab

Independent, offline lab around the real [`procedural-gems@0.2.0`](https://www.npmjs.com/package/procedural-gems/v/0.2.0) package (ZyFou, MIT): mineral/cut/seed picker, WebGL2 refraction viewer, scroll-driven `mountGem` morph, and PNG export via `toPNG` / `download`.

## Commands

```sh
cd apps/procedural-gems-lab
bun install
bun run dev          # Vite dev server (localhost only)
bun run typecheck
bun test
bun run build
bun run verify-ages  # 72h / 3-day rule on bun.lock
```

## Architecture

- **Viewer:** `new Gem(...)` added to a `three@0.187.0` scene with `OrbitControls`, ACES tone mapping, and `gem.set({ environment, ... })` for the built-in lighting rigs.
- **Scroll morph:** `mountGem` from `procedural-gems/dom` with `stops` and `progress: "element"` (CSS fallback when `mountGem` returns `null`).
- **Export:** `toPNG` + `download` from `procedural-gems/export` (off-screen snapshot; separate from the live viewer context).
- **WebGL2:** `isSupported()` gates the viewer; no fake gem when unsupported.

## Package provenance

| Package | Version | Integrity (npm) |
| --- | --- | --- |
| `procedural-gems` | `0.2.0` | `sha512-BuvgbMrwwQ8wqdEvElu+jqhL2k38lcV5sfZH8t1rof0e+4pY7+148auEOXc21pLBsYcBoBz2mfXqTOA0vwwuqQ==` |
| `three` | `0.187.0` | `sha512-Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA==` |

- Git tag [`v0.2.0`](https://github.com/ZyFou/ProceduralGems/releases/tag/v0.2.0) at commit `b807b933f6234dc627d2afb0e98cec563352b715` (same release as the npm tarball; we do **not** install from git or current `main`).
- We intentionally did **not** use `0.0.0-stage`, `0.1.0`, or a clean-room reimplementation.

## 3-day rule (ages at lab install)

`bunfig.toml` sets `minimumReleaseAge = 259200` (72 hours). Exact pins only — no carets or tildes; `bun.lock` is committed.

Verified against cutoff **now − 72h** at install time (`bun run verify-ages`). Youngest direct dependency: `procedural-gems@0.2.0` (published `2026-11-26T20:03:06.702Z`). Lab stack pins include `react@19.3.1`, `vite@8.3.5`, `typescript@6.0.3`, `lucide-react@1.81.0`, `@types/node@26.6.11`, and `happy-dom@21.0.4`.

## Credits & links

- [ProceduralGems (GitHub)](https://github.com/ZyFou/ProceduralGems) — MIT
- [Playground](https://gems.zyfod.dev)
- [npm v0.2.0](https://www.npmjs.com/package/procedural-gems/v/0.2.0)
- [Source post](https://x.com/zy_fou/status/2126043200171512184)

This demo is **not** official. See `THIRD_PARTY_LICENSES.md` for MIT notices.

## Production bundle

After `bun run build`, main JS gzip is about **256 kB** (Three.js + procedural-gems shader).