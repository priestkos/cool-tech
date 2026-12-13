
import * as React from "react";
import {
  BarChart, ChartCard, ChartDelta, ChartFigure, ChartHeader, ChartLegend, ChartRange, ChartTitle, LineChart,
  type ChartSeries,
} from "@/components/fabricui/chart";
import { Slides } from "@/components/docs/slides";
import "./chart-demo.css";

// the same three screens and data as the original Chart page

// colours: the validated dark categorical order (blue, orange, aqua, yellow, magenta, green)
const C = { blue: "#338ced", orange: "#e76624", aqua: "#00a888", yellow: "#d28e05", magenta: "#e24d8b", green: "#0aac23", gray: "#6e6e6e" };

// ---------- 1. revenue: a steady climb, quieter weekends, some noise ----------
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const today = new Date(2026, 10, 30);
const days = Array.from({ length: 180 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - 179 + i));
// a growing business: a steady climb with slow swells, a little quieter at weekends
const revenue = days.map((d, i) => {
  const wk = d.getDay() === 0 || d.getDay() === 6 ? 0.93 : 1;
  return Math.round((2300 + i * 15 + 260 * Math.sin(i / 9) + 140 * Math.sin(i / 3.7 + 1)) * wk * (0.97 + rnd() * 0.06));
});
const money = (v: number) => "$" + Math.round(v).toLocaleString("en-US");
const moneyAxis = (v: number) => v === 0 ? "$0" : "$" + (v >= 1000 ? v / 1000 + "K" : v);
const slice = (n: number) => ({
  labels: days.slice(-n),
  series: [
    { name: "Revenue", values: revenue.slice(-n), color: C.blue, gradient: [C.aqua, C.blue], area: true, width: 2.5 },
    { name: "Previous period", values: revenue.slice(-2 * n, -n), color: C.gray },
  ] as ChartSeries[],
});
const SLICES = { 7: slice(7), 30: slice(30), 90: slice(90) };
const total = (n: number) => revenue.slice(-n).reduce((a, b) => a + b, 0);
const delta = (n: number) => {
  const cur = total(n), prev = revenue.slice(-2 * n, -n).reduce((a, b) => a + b, 0);
  return Math.abs(((cur - prev) / prev) * 100).toFixed(1) + "%";
};

// ---------- 2. signups by day ----------
const SIGNUPS = {
  labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  values: [182, 236, 214, 268, 301, 144, 121],
};
const count = (v: number) => v.toLocaleString("en-US");

// ---------- 3. customers by stage, weekly, June to November ----------
seed = 21;
const weeks = Array.from({ length: 26 }, (_, i) => new Date(2026, 5, 1 + i * 7));
const wave = (base: number, amp: number, drift: number, ph: number) => weeks.map((_, i) =>
  Math.max(2, Math.round(base + drift * i + amp * Math.sin(i / 3.2 + ph) + amp * 0.45 * Math.sin(i / 1.4 + ph * 2) + (rnd() - 0.5) * amp * 0.5)));
const stages: ChartSeries[] = [
  { name: "Trial", values: wave(180, 22, 2.2, 0.4), color: C.blue },
  { name: "Potential", values: wave(150, 18, 1.4, 1.6), color: C.orange },
  { name: "Converted", values: wave(78, 12, 1.0, 2.6), color: C.aqua },
  { name: "Customers", values: wave(58, 9, 1.1, 0.9), color: C.yellow },
  { name: "Active", values: wave(34, 7, 0.5, 3.4), color: C.magenta },
  { name: "Loyal", values: wave(14, 4, 0.35, 2.0), color: C.green },
];
const latest = stages.reduce((a, s) => a + s.values[s.values.length - 1], 0);

const RANGES = [{ value: 7, label: "7D" }, { value: 30, label: "30D" }, { value: 90, label: "90D" }];

function Revenue() {
  const [n, setN] = React.useState<7 | 30 | 90>(30);
  const totalEl = React.useRef<HTMLParagraphElement>(null);
  const shown = React.useRef(0);
  // the figure counts to its new total alongside the line
  React.useLayoutEffect(() => {
    const el = totalEl.current!, cur = total(n), from = shown.current, t0 = performance.now();
    let raf = 0;
    if (!from || matchMedia("(prefers-reduced-motion: reduce)").matches) { shown.current = cur; el.textContent = money(cur); return; }
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / 600), e = 1 - (1 - t) ** 5;
      shown.current = from + (cur - from) * e;
      el.textContent = money(shown.current);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  return (
    <ChartCard aria-labelledby="rev-title">
      <ChartHeader>
        <div>
          <ChartTitle id="rev-title">Revenue</ChartTitle>
          <ChartFigure hero ref={totalEl} suppressHydrationWarning>{money(total(30))}</ChartFigure>
          <ChartDelta value={<span>{delta(n)}</span>}><span>vs previous {n} days</span></ChartDelta>
        </div>
        <ChartRange options={RANGES} value={n} onValueChange={v => setN(v as 7 | 30 | 90)} />
      </ChartHeader>
      <LineChart {...SLICES[n]} format={money} axis={moneyAxis} readout="callouts" title="Revenue by day, with the previous period" />
    </ChartCard>
  );
}

export default function ChartDemo() {
  return (
    <div className="demo-chart contents">
      <div className="demo-chart-room" aria-hidden="true" />
      <Slides labels={["Area", "Bar", "Line"]}>
        <Revenue />
        <ChartCard className="ch-card--narrow" aria-labelledby="su-title">
          <ChartHeader>
            <div>
              <ChartTitle id="su-title">Signups this week</ChartTitle>
              <ChartFigure>1,466</ChartFigure>
              <ChartDelta value="8.2%">vs last week</ChartDelta>
            </div>
          </ChartHeader>
          <BarChart {...SIGNUPS} color={C.blue} name="Signups" format={count} title="Signups by day this week" />
        </ChartCard>
        <ChartCard aria-labelledby="cu-title">
          <ChartHeader>
            <div>
              <ChartTitle id="cu-title">Customers by stage</ChartTitle>
              <ChartFigure>{latest.toLocaleString("en-US")}<small>accounts</small></ChartFigure>
              <ChartLegend items={stages} />
            </div>
          </ChartHeader>
          <LineChart labels={weeks} series={stages} ticks="months" format={count} axis={v => String(v)} title="Customers by stage, weekly from June to November" />
        </ChartCard>
      </Slides>
    </div>
  );
}
