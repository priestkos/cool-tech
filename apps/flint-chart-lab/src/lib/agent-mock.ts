import type { ChartAssemblyInput } from "flint-chart"
import { stableStringify } from "@/lib/format-json"

export type AgentEditResult = {
  summary: string
  before: string
  after: string
  nextInput: ChartAssemblyInput
}

type AgentRule = {
  id: string
  chip: string
  match: RegExp
  apply: (input: ChartAssemblyInput) => { summary: string; next: ChartAssemblyInput }
}

function cloneInput(input: ChartAssemblyInput): ChartAssemblyInput {
  return structuredClone(input)
}

const RULES: AgentRule[] = [
  {
    id: "economist-theme",
    chip: "Use Economist theme",
    match: /\beconomist\b|theme.*economist/i,
    apply: (input) => {
      const next = cloneInput(input)
      next.theme_spec = "economist"
      return { summary: "Set theme_spec to the economist preset.", next }
    },
  },
  {
    id: "line-chart",
    chip: "Switch to line chart",
    match: /line\s*chart|trend|over time/i,
    apply: (input) => {
      const next = cloneInput(input)
      if (next.chart_spec) {
        next.chart_spec = { ...next.chart_spec, chartType: "Line Chart" }
      }
      return { summary: "Changed chartType to Line Chart.", next }
    },
  },
  {
    id: "bar-chart",
    chip: "Switch to bar chart",
    match: /bar\s*chart|compare categories/i,
    apply: (input) => {
      const next = cloneInput(input)
      if (next.chart_spec) {
        next.chart_spec = { ...next.chart_spec, chartType: "Bar Chart" }
      }
      return { summary: "Changed chartType to Bar Chart.", next }
    },
  },
  {
    id: "stacked",
    chip: "Stack by color field",
    match: /stack|stacked|break down by/i,
    apply: (input) => {
      const next = cloneInput(input)
      if (next.chart_spec) {
        next.chart_spec = { ...next.chart_spec, chartType: "Stacked Bar Chart" }
      }
      return { summary: "Changed chartType to Stacked Bar Chart.", next }
    },
  },
  {
    id: "title",
    chip: "Add a short title",
    match: /title|heading|caption/i,
    apply: (input) => {
      const next = cloneInput(input)
      const current = next.chart_spec?.title
      const title =
        typeof current === "string" && current.trim().length > 0
          ? current
          : "Flint semantic chart"
      if (next.chart_spec) {
        next.chart_spec = { ...next.chart_spec, title }
      }
      return { summary: `Set chart_spec.title to "${title}".`, next }
    },
  },
]

export function listAgentChips(): string[] {
  return RULES.map((r) => r.chip)
}

export function runAgentPrompt(
  prompt: string,
  input: ChartAssemblyInput,
): AgentEditResult | { summary: string; note: string } {
  const trimmed = prompt.trim()
  if (!trimmed) {
    return { summary: "No prompt", note: "Type a request or tap a chip." }
  }

  for (const rule of RULES) {
    if (rule.match.test(trimmed)) {
      const { summary, next } = rule.apply(input)
      const before = stableStringify(input)
      const after = stableStringify(next)
      return { summary, before, after, nextInput: next }
    }
  }

  return {
    summary: "No matching offline rule",
    note: "This lab only applies scripted edits (themes, chart types, titles). Try a chip or rephrase.",
  }
}