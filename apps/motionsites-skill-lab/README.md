# MotionSites Skill Lab

Static Vite lab that builds three hero sections from the vendored [MotionSites Web Builder](https://github.com/Motionsites-AI/claude-skill) skill (`v2.0.0`, commit `89c4591`, MIT). The skill slice is `vendor/motionsites-skill/` (`SKILL.md` and `references/`). `examples/` and `media/` are not in this tree. See `UPSTREAM.md`.

## Run

```bash
cd apps/motionsites-skill-lab
bun install
bun run dev
```

Hero motion uses `framer-motion@11.18.2`. Fonts are `@fontsource-variable/inter` and `@fontsource/instrument-serif` (bundled, no font CDN). Hero art is procedural CSS and inline SVG. `prefers-reduced-motion: reduce` turns the motion presets off (`src/lib/reduced-motion.ts`).

There is no MotionSites MCP server and no runtime call to a third-party API.

## Scripts

- `bun test`
- `bun run typecheck`
- `bun run build`
- `bun run smoke`
- `bun run audit:lockfile`

`bunfig.toml` sets `[install] minimumReleaseAge = 259200`.
