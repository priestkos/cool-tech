const BKlit_CHARTS = {
  "area-chart": "area-chart",
  "candlestick-chart": "candlestick-chart",
  "funnel-chart": "funnel-chart",
  "radar-chart": "radar-chart",
} as const;

export type BklitChartSlug = keyof typeof BKlit_CHARTS;

export function bklitInstallCommand(slug: BklitChartSlug): string {
  const name = BKlit_CHARTS[slug];
  return `npx shadcn@latest add @bklit/${name}`;
}

export const HOSTED_REGISTRY_CAVEAT =
  "Installs from Bklit's hosted registry, which serves the latest main, not the pinned commit this demo was built from (2dbc18a).";

export const REPRODUCE_BUILD_SNIPPET = `# Reproduce this demo's chart versions (not needed to run the app)
git clone https://github.com/bklit/bklit-ui.git /tmp/bklit-ui
cd /tmp/bklit-ui && git checkout 2dbc18a08e57d273603d05591f86029f5e445078
cd packages/ui && npx shadcn@4.22.1 build registry.json --output /tmp/bklit-r
# serve /tmp/bklit-r at http://127.0.0.1:3100/ then:
node scripts/apply-upstream-registry.mjs`;
