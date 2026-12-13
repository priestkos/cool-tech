# Svgt Component Forge

Client-side lab for real [`@svgt/core@0.1.0`](https://github.com/pheralb/svgt) (MIT). It converts SVG into framework components in the browser. No CLI and no server.

## Run

```bash
cd apps/svgt-component-forge
bun install
bun run dev
bun run typecheck
bun test
bun run build
```

`scripts.build` is exactly `tsc -b && vite build`, so the site build passes `--base`.

## What’s inside

`src/features/forge/convert.ts` calls `transform` from `@svgt/core`, and uses `FRAMEWORK_IDS`, `FRAMEWORKS`, and `fileName` from `@svgt/core/frameworks`. The lab starts on framework `react` and sample `simpleIcon`. Samples: `simpleIcon`, `multiPathLogo`, `gradientIds`, `inlineStyles`. Output covers every id in `FRAMEWORK_IDS`.

`DEFAULT_SETTINGS`: component name `ForgeIcon`, `typescript` true, `exportType` `default`, `keepDimensions` true, `expandProps` `end`, `trimWhitespace` false, `svgPropsJson` empty. TypeScript is passed only when `FRAMEWORKS[framework].typescriptOption` is set.

Invalid SVG and bad `svgProps` JSON return `{ ok: false, message }`. `svgProps` must be a JSON object whose values are strings or null.

## Pin

`@svgt/core@0.1.0`, git commit [`57c26ac50484d648c9e4069107eb6219fbb51688`](https://github.com/pheralb/svgt/commit/57c26ac50484d648c9e4069107eb6219fbb51688), published 2026-11-29, MIT. `bunfig.toml` sets `minimumReleaseAge = 259200` (72h). Unofficial.

Screenshots live in `docs/`.
