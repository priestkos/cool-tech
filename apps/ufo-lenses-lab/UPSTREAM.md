# Upstream — ufo-lenses

## Pinned package

| Package | Version | Published (UTC) | License |
| --- | --- | --- | --- |
| [ufo-lenses](https://www.npmjs.com/package/ufo-lenses/v/0.1.1) | **0.1.1** | 2026-12-30T10:56:04.183Z | MIT |

Source repository: [mesqme/ufo-lenses](https://github.com/mesqme/ufo-lenses).  
This lab consumes the published npm build (`import` from `ufo-lenses/r3f`); no upstream source tree is vendored in the repo.

MIT copyright and license text ship with the package under `node_modules/ufo-lenses/LICENSE`.

## Integration

- React adapter: `<Lens />` from `ufo-lenses/r3f` with `compareAt` split (lens bokeh vs disk blur).
- Six vintage profiles from the package: `summicron`, `sonnar`, `takumar`, `planar`, `sekor`, `zuiko`.

## Patches

| Target | Change |
| --- | --- |
| `three@0.187.0` (npm) | No patch. `MathUtils.generateUUID` in 0.187.0 already uses `crypto.getRandomValues()`. |
| `ufo-lenses@0.1.1` | No patches to upstream JS. |

## Dependency overrides (security / lockfile policy)

Recorded in `package.json` `overrides`: `ws@8.23.4`, `minimatch@11.0.25`, plus shared repo overrides (`cross-spawn`, `zod`, etc.). See `lockfile-age-audit.json` for age eligibility and `bun audit` output.