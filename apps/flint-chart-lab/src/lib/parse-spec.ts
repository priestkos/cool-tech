import type { ChartAssemblyInput } from "flint-chart"
import { validateChartInput } from "flint-chart/validate"

export type ParseResult =
  | { ok: true; input: ChartAssemblyInput }
  | { ok: false; message: string }

export function parseSpecText(text: string): ParseResult {
  const trimmed = text.trim()
  if (!trimmed) {
    return { ok: false, message: "Spec is empty. Paste a Flint ChartAssemblyInput JSON object." }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed) as unknown
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Invalid JSON"
    return { ok: false, message: `JSON parse error: ${msg}` }
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, message: "Root value must be a JSON object (ChartAssemblyInput)." }
  }

  const input = parsed as ChartAssemblyInput
  try {
    validateChartInput(input)
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Validation failed"
    return { ok: false, message: msg }
  }

  return { ok: true, input }
}