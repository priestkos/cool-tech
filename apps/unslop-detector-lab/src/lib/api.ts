import type { PlatformKind } from "../../server/types.ts"

export type DetectResponse = {
  findings: Array<{
    rule: string
    family: string
    severity: "critical" | "noticeable" | "minor"
    file: string
    line: number
    snippet: string
    message: string
    fix: string
  }>
  score: {
    score: number
    maxScore: number
    counts: { critical: number; noticeable: number; minor: number }
    penalty: number
    band: string
  }
  json: unknown
  sarif: unknown
}

export async function detectCode(body: {
  code: string
  filename: string
  platform: PlatformKind
}): Promise<DetectResponse> {
  const res = await fetch("/api/detect", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`)
  return data as DetectResponse
}

export type RuleRow = {
  id: string
  severity: string
  family: string
  message: string
  fix: string
  stacks: string[] | "all"
  platforms: string[] | "all"
}

export async function fetchRules(q: string, platform: PlatformKind) {
  const params = new URLSearchParams({ q, platform })
  const res = await fetch(`/api/rules?${params}`)
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`)
  return data as { count: number; rules: RuleRow[] }
}