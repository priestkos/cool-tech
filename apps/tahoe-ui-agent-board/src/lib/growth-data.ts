export type Weeks = 4 | 12
export type Segment = "all" | "enterprise" | "startup"

export type ChartId = "weekly-signups" | "activation" | "cost-per-customer" | "channel-mix"

export const DEFAULT_CHART_ORDER: ChartId[] = [
  "weekly-signups",
  "activation",
  "cost-per-customer",
  "channel-mix",
]

export const CHART_META: Record<
  ChartId,
  { title: string; subtitle: string; unit?: string; emphasizeWhenCut?: boolean }
> = {
  "weekly-signups": {
    title: "Weekly signups",
    subtitle: "Net new accounts per week",
  },
  activation: {
    title: "Activation rate",
    subtitle: "Share completing first project",
    unit: "%",
  },
  "cost-per-customer": {
    title: "Cost per customer",
    subtitle: "Paid spend divided by activated accounts",
    unit: "$",
    emphasizeWhenCut: true,
  },
  "channel-mix": {
    title: "Channel mix",
    subtitle: "Share of qualified pipeline by source",
    unit: "%",
  },
}

/** Deterministic sample series — no randomness, stable across themes. */
export function seriesFor(chart: ChartId, weeks: Weeks, segment: Segment): number[] {
  const len = weeks === 4 ? 4 : 12
  const segShift = segment === "enterprise" ? 1.12 : segment === "startup" ? 0.88 : 1
  const base: Record<ChartId, number[]> = {
    "weekly-signups": weeks === 4 ? [420, 455, 498, 512] : [380, 402, 415, 430, 441, 458, 470, 488, 501, 512, 520, 534],
    activation: weeks === 4 ? [41, 42, 44, 43] : [36, 37, 38, 39, 40, 41, 42, 43, 44, 43, 44, 45],
    "cost-per-customer": weeks === 4 ? [148, 156, 172, 189] : [112, 118, 121, 125, 130, 134, 139, 148, 152, 161, 172, 189],
    "channel-mix": weeks === 4 ? [38, 34, 28, 31] : [42, 40, 38, 36, 35, 33, 31, 30, 29, 28, 27, 26],
  }
  return base[chart].slice(0, len).map((v) => Math.round(v * segShift * 10) / 10)
}

export function trendLabel(chart: ChartId, weeks: Weeks, segment: Segment): string {
  const points = seriesFor(chart, weeks, segment)
  const first = points[0] ?? 0
  const last = points.at(-1) ?? 0
  const delta = last - first
  const up = delta > 0
  if (chart === "cost-per-customer") {
    return up ? `↑ ${Math.abs(delta).toFixed(0)} vs start — rising CAC` : `↓ ${Math.abs(delta).toFixed(0)} vs start`
  }
  return up ? `↑ ${Math.abs(delta).toFixed(0)} vs start` : `↓ ${Math.abs(delta).toFixed(0)} vs start`
}