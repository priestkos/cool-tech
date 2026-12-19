export type TraceStepJson = {
  action: string | null
  label: string | null
  state: Record<string, string>
}

export type VerifyResultBody = {
  ok: true
  tlaSpec: string
  result: {
    status: string
    generatedStates: number
    distinctStates: number
    depth: number
    elapsedMs: number
    violation: { name: string; trace: TraceStepJson[] } | null
    failure: { code: number; message: string } | null
  }
}