# MotionSites Skill Lab — plan

## Goal

Static Vite lab that demonstrates building cinematic hero sections by following the real MIT MotionSites Web Builder skill (v2.0.0 @ `89c4591`), with live motion presets, reduced-motion handling, and a workflow walkthrough.

## MVP (in scope)

1. Three hero sections built from skill `references/techniques/` and `references/craft.md` (not from excluded `examples/` or `media/`).
2. Side-by-side workflow panel quoting/summarizing SKILL.md steps 1–6.
3. Section selector + motion preset toggles (blur-rise, scroll-reveal, parallax, type-mask) with reduced-motion override.
4. Responsive layout (desktop + mobile).
5. Unit tests for preset registry, sections, reduced-motion logic; typecheck, build, browser smoke, committed screenshot + video.

## Out of scope

- MotionSites MCP, example prompts, media shelf assets, runtime third-party network calls, API keys.

## Stack

- Bun + Vite 8 + React 19 + Tailwind 4 + shadcn base-mira + Framer Motion (per `references/builders.md`).
- Self-hosted fonts via `@fontsource` (Inter + Instrument Serif per `craft.md` pairings).

## Tasks

- [x] Vendor MIT skill slice + UPSTREAM.md
- [x] App shell, heroes, presets
- [x] Tests + lockfile age audit
- [x] Build, smoke, docs media, tracking JSON, PR