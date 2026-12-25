# Vendored ComfyUI Motion Previs Studio

| Field | Value |
| --- | --- |
| Repository | https://github.com/navarisun1982/comfyui-motion-previs-studio |
| Commit | `953c80ff057b7a98cafd16fe93fe2a6798bb65cd` |
| Committed (UTC) | 2026-11-16T00:05:27Z |
| License | MIT (`vendor/upstream/LICENSE`) |

## Vendored paths

| Path | Contents |
| --- | --- |
| `vendor/upstream/src/` | React 19 + Three.js studio source |
| `vendor/upstream/public/` | Static assets (full `public/models/` GLB set; ~15 MB) |
| `vendor/upstream/workflows/` | Bundled ComfyUI workflow templates |
| `vendor/upstream/tests/` | Upstream unit tests (subset run in CI via `bun test`) |

Copied from the pinned commit on 2026-12-03. Lab-only patches live under `vendor/upstream/src/lab/` (static hosting, mocked ComfyUI, no runtime network).

Security hardening (CodeQL, minimal diffs):

- `vendor/upstream/src/utils/safeMediaUrl.ts` — same-origin/blob/data only for `<img>` / `<video>` `src`
- `vendor/upstream/src/utils/secureRandom.ts` — `crypto.getRandomValues` for environment ids in `objectReasoner.ts`
- `modelStorage.ts` — logging avoids user-controlled format strings

## Asset library note

The upstream studio ships **200+ procedural/catalog assets** in code plus downloadable GLBs. This lab includes the full vendored `public/models/` pack (10 reference GLBs/FBXs). No external CDN model fetches at runtime.

## Dependency downgrades (72h rule)

See `lockfile-age-audit.json` for the full transitive audit (cutoff before `2026-12-22T11:29:00Z`, `bun audit` clean). Lab toolchain pins include `vite@8.4.5`, `@vitejs/plugin-react@6.4.0`, `parse5@8.1.1` (override via `jsdom`), and `hono@4.13.28` override. Notable pins vs upstream `package.json`:

- `three` 0.177.0 (upstream 0.186.1)
- `@mediapipe/tasks-vision` 0.10.20 (upstream ^1.2.2)
- `lucide-react` 0.544.0 (upstream ^1.16.0)