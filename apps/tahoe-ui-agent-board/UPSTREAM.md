# Tahoe UI upstream pin

| Field | Value |
|-------|-------|
| Package | `tahoeui@0.1.4` |
| Commit | `04f4508633bd43fc7047da271103ad752090348d` |
| Published | `2026-12-28T03:49:31.378Z` |
| License | MIT |
| Repository | https://github.com/bravohenry/tahoeui |
| Docs | https://www.z1han.com/tahoeui |
| Launch post | https://x.com/z1hanhuang/status/2136941203300212798 |

## Install method

Source was copied with the upstream CLI (same as `npx tahoeui@0.1.4`):

```bash
node node_modules/tahoeui/tahoeui.mjs init
node node_modules/tahoeui/tahoeui.mjs add <all 26 components>
```

Components live under `src/components/tahoeui/`. The npm package remains a **devDependency** for reproducible re-sync only; runtime imports use the vendored tree.

## Patches

1. **`src/components/tahoeui/ui/tool-call.tsx`** — `toolState` switch: duplicate `input-available` / `input-streaming` return paths so TypeScript 6 does not reject intentional fallthrough (behavior unchanged).

## Pruning

Only Tahoe `source/` files installed by `init` + `add` are committed. The CLI package’s tests, `tahoeui.mjs`, and unused upstream files are not vendored into `src/`.