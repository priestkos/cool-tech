import {
  assembleChartjs,
  assembleECharts,
  assembleVegaLite,
  type ChartAssemblyInput,
} from "flint-chart"
import { validateChart, type ValidationBackend } from "flint-chart/validate"

export type TargetKey = "vegalite" | "echarts" | "chartjs"

export const TARGET_LABELS: Record<TargetKey, string> = {
  vegalite: "Vega-Lite",
  echarts: "ECharts",
  chartjs: "Chart.js",
}

export type CompileBundle = {
  input: ChartAssemblyInput
  targets: Record<
    TargetKey,
    {
      valid: boolean
      warnings: string[]
      errors: string[]
      spec: unknown | null
    }
  >
}

function warningText(w: { message?: string }): string {
  return w.message ?? "Warning"
}

function errorText(e: { message?: string }): string {
  return e.message ?? "Error"
}

function assembleForTarget(target: TargetKey, input: ChartAssemblyInput): unknown {
  switch (target) {
    case "vegalite":
      return assembleVegaLite(input)
    case "echarts":
      return assembleECharts(input)
    case "chartjs":
      return assembleChartjs(input)
    default: {
      const _exhaustive: never = target
      return _exhaustive
    }
  }
}

export function compileInput(input: ChartAssemblyInput): CompileBundle {
  const targets = {} as CompileBundle["targets"]
  for (const target of ["vegalite", "echarts", "chartjs"] as const) {
    const backend: ValidationBackend = target
    const result = validateChart(input, backend)
  const errors = (result.errors ?? []).map(errorText)
  const warnings = (result.warnings ?? []).map(warningText)
    let spec: unknown | null = null
    if (result.valid && errors.length === 0) {
      try {
        spec = assembleForTarget(target, input)
      } catch (error) {
        const msg = error instanceof Error ? error.message : "Assembly failed"
        errors.push(msg)
      }
    }
    targets[target] = {
      valid: Boolean(result.valid) && errors.length === 0,
      warnings,
      errors,
      spec,
    }
  }
  return { input, targets }
}