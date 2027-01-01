# Tahoe UI Agent Board

Interactive gallery and growth-dashboard handoff demo for [Tahoe UI](https://www.z1han.com/tahoeui) pinned at **`tahoeui@0.1.4`** (commit `04f4508633bd43fc7047da271103ad752090348d`).

## Run

```bash
cd apps/tahoe-ui-agent-board
bun install
bun run dev
```

## Scripts

| Script | Purpose |
|--------|---------|
| `bun run build` | Production build to `dist/` |
| `bun run audit:lockfile` | 72h lockfile age gate + `bun audit` |
| `bun run verify:ui` | Headless Chromium walkthrough (after `build`) |

## Views

1. **Component gallery** — all 26 Tahoe UI components with accent / theme / shape / size chrome.
2. **Growth board** — ask *What should we cut?* to promote the cost-per-customer chart, then adjust period and segment filters directly.

Upstream notes: `UPSTREAM.md`.