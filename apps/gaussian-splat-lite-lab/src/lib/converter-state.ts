export type ConverterOutputFormat = "rad" | "sog"

export type ConverterFormState = {
  format: ConverterOutputFormat
  memoryBudgetGiB: number
  lodBase: number
  radChunked: boolean
}

export const DEFAULT_CONVERTER_STATE: ConverterFormState = {
  format: "rad",
  memoryBudgetGiB: 2,
  lodBase: 1.75,
  radChunked: false,
}

export type ConverterUiPhase = "idle" | "running" | "done" | "error"

export type ConverterUiState = {
  phase: ConverterUiPhase
  progressPercent: number
  statusLine: string
  outputBytes: number | null
  outputName: string | null
  error: string | null
}

export const INITIAL_CONVERTER_UI: ConverterUiState = {
  phase: "idle",
  progressPercent: 0,
  statusLine: "Drop a PLY or SPZ file to convert in-browser.",
  outputBytes: null,
  outputName: null,
  error: null,
}

export function buildConverterFlags(form: ConverterFormState): Record<string, string | number | boolean> {
  const flags: Record<string, string | number | boolean> = {
    "lod-base": form.lodBase,
  }
  if (form.format === "rad" && form.radChunked) {
    flags["rad-chunked"] = true
  }
  return flags
}

export function reduceConverterProgress(
  state: ConverterUiState,
  event: { progress?: { percent: number; line: string }; log?: { level: string; message?: string } },
): ConverterUiState {
  if (event.progress) {
    return {
      ...state,
      phase: "running",
      progressPercent: Math.round(event.progress.percent),
      statusLine: event.progress.line,
      error: null,
    }
  }
  if (event.log && event.log.level === "error") {
    return {
      ...state,
      phase: "error",
      error: event.log.message ?? "Conversion failed",
    }
  }
  return state
}