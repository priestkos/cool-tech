# Upstream: Bones (bloodandbones.dev)

- **Repository:** https://github.com/spacemandev-git/bones-games-engine
- **Site:** https://bloodandbones.dev
- **Release pinned:** `v0.10.0` (published `2026-12-30T00:35:44Z`)
- **Tag commit:** `ee1648b944e248919d52c6f1dd9a33c84d07ef74`
- **License:** MIT — see `vendor/bones/LICENSE` and per-scene `fonts/OFL-bones.txt` in Blood output.

This demo ships **Blood-compiled browser bundles** under `public/scenes/`, not the full engine tree. `vendor/bones/` holds license text only.

## Blood toolchain used to build scenes

Built outside this repo from a clean checkout at tag `v0.10.0`:

- **Blood:** `0.0.26`
- **LLVM / wasm-ld:** `23.1.8` (from upstream `fetch-native.sh`)
- **Commands (per target):** from repo root after `fetch-native.sh` and `blood pkg fetch`
  - Meadow: `site/scene/meadow` → web publish copied to `public/scenes/meadow/`
  - Town: `tools/bones` town demo → `public/scenes/town_demo/`
  - Terrain: terrain demo → `public/scenes/terrain_demo/`
  - Sky: `start_flight` starter → `public/scenes/start_flight/`

Scene mapping in the lab UI:

| Picker   | Bundle          | Recipe env |
| -------- | --------------- | ---------- |
| Meadow   | `meadow`        | none       |
| Town     | `town_demo`     | `RECIPE=`  |
| Terrain  | `terrain_demo`  | `LAND=`    |
| Foliage  | `terrain_demo`  | `LAND=` + `PLANTS=1` |
| Sky      | `start_flight`  | none       |

`sky_demo` / standalone foliage browser targets are not present in v0.10.0; foliage reuses `terrain_demo` with plants enabled.

## Patches applied before Blood build

1. **Meadow `input` dependency** — In upstream `games/meadow/package.blood`, add `Dep { name: "input" }` so the meadow web workspace links the input package (required for the small-workspace meadow build). Revert is not needed in this repo; only the compiled output is vendored.

## Patches applied in this app (post-build)

Run `bun run postinstall` after copying Blood output (runs `scripts/patch-scene-html.mjs`, which also invokes `scripts/patch-scene-vendor.mjs`).

### `scripts/patch-scene-html.mjs` (per-bundle `index.html`)

- Injects `<!-- bones-scene-lab:bones-set-injector -->` boot script: copies allowed query params to `<meta name="bones-set">` via `setAttribute` (no string-built `<script>` bodies).
- Reads lab shell stash keys (`pending-recipe-env`, `text`, `reload`, `bundle`, `lab-active`) for multiline `LAND` / `RECIPE` only when `lab-active`, bundle path segment, and iframe `_r` match. Stash is **not** cleared in the scene page so Bones `location.reload()` keeps the recipe; the lab shell overwrites/clears keys on the next navigation.
- Removes legacy duplicate query→meta injector blocks left from earlier copies.

### `scripts/patch-scene-vendor.mjs` (runtime bundles)

| File | CodeQL rule | Change |
| ---- | ----------- | ------ |
| `webgl.js` | `js/incomplete-sanitization` | Add `insNl(s, ins)` using `indexOf('\n')` + `slice`; use it in `numbered` / `piled` instead of `.replace('\n', …)` (first newline only). |
| `host.js` | `js/overly-large-range` | Replace `SITE` path class `[!$-;=?-Z…]` with explicit pchar-style class `[A-Za-z0-9!$&'()*+,;=:@/?._~\-]` (no accidental `$-;` / `?-Z` ranges). |
| `index.html` | `js/bad-code-sanitization` | Rewrite WebGPU worker bootstrap: `hostHref` from `new URL(...)`, worker body built with `['…', JSON.stringify(hostHref), '…'].join('')` instead of a template literal inside `Blob(…)`. |

No three.js or `MathUtils.generateUUID` patch applies: the browser host uses Bones WASM + WGSL, not vendored three.js.

## Vendored file policy

Only files under `public/scenes/{meadow,town_demo,terrain_demo,start_flight}/` that the iframe loads at runtime are committed. Unused upstream CLI, tests, docs, and other Blood targets were not copied.

## Rebuild checklist

1. Checkout `v0.10.0`, apply meadow `input` dep if needed.
2. Blood web build each bundle; copy artifacts into `public/scenes/<bundle>/`.
3. Run `bun run postinstall` (patch HTML).
4. Run `bun run build` and Playwright smoke/capture on **preview** (not dev).