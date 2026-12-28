import type { ChartAssemblyInput } from "flint-chart"

export type SampleScenario = {
  id: string
  title: string
  blurb: string
  input: ChartAssemblyInput
}

export const SAMPLE_SCENARIOS: SampleScenario[] = [
  {
    id: "time-series",
    title: "Site visits over months",
    blurb: "Line chart with a temporal field and a measure.",
    input: {
      data: {
        values: [
          { month: "2025-01", visits: 420 },
          { month: "2025-02", visits: 510 },
          { month: "2025-03", visits: 480 },
          { month: "2025-04", visits: 620 },
          { month: "2025-05", visits: 590 },
          { month: "2025-06", visits: 710 },
        ],
      },
      semantic_types: { month: "YearMonth", visits: "Quantity" },
      chart_spec: {
        chartType: "Line Chart",
        encodings: { x: { field: "month" }, y: { field: "visits" } },
      },
    },
  },
  {
    id: "categorical-bars",
    title: "Revenue by region",
    blurb: "Bar chart comparing categories on one measure.",
    input: {
      data: {
        values: [
          { region: "North", revenue: 120 },
          { region: "South", revenue: 90 },
          { region: "East", revenue: 150 },
          { region: "West", revenue: 110 },
        ],
      },
      semantic_types: { region: "Category", revenue: "Quantity" },
      chart_spec: {
        chartType: "Bar Chart",
        encodings: { x: { field: "region" }, y: { field: "revenue" } },
      },
    },
  },
  {
    id: "scatter-correlation",
    title: "Study hours vs score",
    blurb: "Scatter plot relating two numeric fields.",
    input: {
      data: {
        values: [
          { hours: 2, score: 58 },
          { hours: 4, score: 65 },
          { hours: 6, score: 72 },
          { hours: 8, score: 81 },
          { hours: 10, score: 88 },
          { hours: 12, score: 92 },
        ],
      },
      semantic_types: { hours: "Quantity", score: "Quantity" },
      chart_spec: {
        chartType: "Scatter Plot",
        encodings: { x: { field: "hours" }, y: { field: "score" } },
      },
    },
  },
  {
    id: "stacked-series",
    title: "Quarterly sales by product",
    blurb: "Stacked bars with color encoding for series.",
    input: {
      data: {
        values: [
          { quarter: "Q1", product: "Alpha", sales: 42 },
          { quarter: "Q1", product: "Beta", sales: 28 },
          { quarter: "Q2", product: "Alpha", sales: 51 },
          { quarter: "Q2", product: "Beta", sales: 35 },
          { quarter: "Q3", product: "Alpha", sales: 47 },
          { quarter: "Q3", product: "Beta", sales: 44 },
          { quarter: "Q4", product: "Alpha", sales: 60 },
          { quarter: "Q4", product: "Beta", sales: 39 },
        ],
      },
      semantic_types: { quarter: "Category", product: "Category", sales: "Quantity" },
      chart_spec: {
        chartType: "Stacked Bar Chart",
        encodings: {
          x: { field: "quarter" },
          y: { field: "sales" },
          color: { field: "product" },
        },
      },
    },
  },
]

export const DEFAULT_SAMPLE_ID = SAMPLE_SCENARIOS[1]?.id ?? "categorical-bars"

export function sampleById(id: string): SampleScenario | undefined {
  return SAMPLE_SCENARIOS.find((s) => s.id === id)
}