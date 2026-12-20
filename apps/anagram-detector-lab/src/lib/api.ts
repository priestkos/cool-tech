export type SegmentRow = {
  label: "H" | "AA" | "AG" | string
  start: number
  end: number
  length: number
  preview: string
}

export type AnalyzeResponse = {
  verdict: "Human" | "Mixed" | "AI" | "not_applicable" | string
  ai_share: number | null
  status: string
  word_count: number
  character_counts?: Record<string, number>
  segments: SegmentRow[]
  timing_ms?: { inference?: number; total?: number }
  language?: string | null
  coverage?: Record<string, unknown>
  raw?: unknown
  error?: string
}

export type HealthResponse = {
  ok: boolean
  model: string
  revision: string
  device: string
  weights_cached: boolean
  weights_loaded: boolean
  model_load_ms?: number | null
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch("/api/health")
  if (!res.ok) throw new Error(`Health check failed (${res.status})`)
  return (await res.json()) as HealthResponse
}

export async function analyzeText(text: string): Promise<AnalyzeResponse> {
  const res = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  })
  const data = (await res.json()) as AnalyzeResponse
  if (!res.ok) {
    throw new Error(data.error ?? `Analyze failed (${res.status})`)
  }
  return data
}