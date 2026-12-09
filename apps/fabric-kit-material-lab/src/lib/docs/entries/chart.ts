import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "chart",
  title: "Chart",
  group: "Display",
  description: "Area, bar and line. Hover a chart, or focus it and use the arrow keys.",
  files: ["components/fabricui/chart.tsx", "components/fabricui/chart.css", "lib/fabricui/chart-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/dither.js", "lib/fabricui/goo-slide.js"],
  usage: `"use client";

import * as React from "react";
import { ChartCard, ChartHeader, ChartTitle, ChartFigure, ChartDelta, LineChart } from "@/components/fabricui/chart";

export function Revenue({ days, values }: { days: Date[]; values: number[] }) {
  // the same array until the data changes (a new one makes the lines glide again)
  const series = React.useMemo(() => [{ name: "Revenue", values, color: "#338ced", area: true }], [values]);
  return (
    <ChartCard aria-labelledby="rev">
      <ChartHeader>
        <div>
          <ChartTitle id="rev">Revenue</ChartTitle>
          <ChartFigure hero>$137,261</ChartFigure>
          <ChartDelta value="5.1%">vs previous 30 days</ChartDelta>
        </div>
      </ChartHeader>
      <LineChart
        labels={days}
        series={series}
        format={v => "$" + v.toLocaleString("en-US")}
        title="Revenue by day"
      />
    </ChartCard>
  );
}`,
  props: [
    { name: "LineChart labels", type: "(Date | string)[]", description: "One per point. Dates read as \"Nov 30\" (or \"Nov\")." },
    { name: "LineChart series", type: "{ name, values, color, gradient?, area?, width? }[]", description: "The lines. gradient runs left to right along the line; area adds a dithered fill under it; width is in px (2)." },
    { name: "LineChart ticks", type: "\"days\" | \"months\" | \"all\"", default: "\"days\"", description: "Which points get a date pill: five spread out, each month's first, or every one." },
    { name: "LineChart readout", type: "\"tooltip\" | \"callouts\"", default: "\"tooltip\"", description: "One tooltip while hovering, or a popup riding above each line's point, always shown." },
    { name: "LineChart glow", type: "boolean", default: "false", description: "A dithered aura behind the lines, round the crosshair." },
    { name: "BarChart", type: "{ labels, values, color?, name?, format?, axis?, title? }", description: "Bars, one per label. name is what a value is, in the tooltip (\"Signups\")." },
    { name: "format / axis", type: "(v: number) => string", description: "How a value reads in readouts and the hidden data table / on the y-axis pills (axis defaults to format)." },
    { name: "title", type: "string", default: "\"Chart\"", description: "What the chart shows, for screen readers." },
    { name: "ChartRange", type: "{ options, value?, defaultValue?, onValueChange? }", description: "A small segmented control (7D / 30D / 90D) whose pill slides to the chosen option." },
    { name: "ChartCard, ChartHeader, ChartTitle, ChartFigure, ChartDelta, ChartLegend", type: "components", description: "The card round a chart: its name, the big figure (hero for the large one), a change with an arrow, and a legend of { name, color }." },
  ],
};

export default entry;
