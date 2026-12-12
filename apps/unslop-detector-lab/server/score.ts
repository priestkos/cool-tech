import type { DetectorFinding } from "./types.ts"

const SEVERITY_WEIGHT = {
  critical: 4,
  noticeable: 2,
  minor: 1,
} as const

export type Severity = keyof typeof SEVERITY_WEIGHT

export function countBySeverity(findings: DetectorFinding[]) {
  const counts = { critical: 0, noticeable: 0, minor: 0 }
  for (const f of findings) {
    counts[f.severity] += 1
  }
  return counts
}

/** Detector-oriented score on the upstream 0–24 scale (higher is healthier). */
export function computeSlopScore(findings: DetectorFinding[]) {
  const counts = countBySeverity(findings)
  const penalty =
    counts.critical * SEVERITY_WEIGHT.critical +
    counts.noticeable * SEVERITY_WEIGHT.noticeable +
    counts.minor * SEVERITY_WEIGHT.minor
  const score = Math.max(0, Math.min(24, 24 - penalty))
  let band: string
  if (score >= 21) band = "Discharged — minor polish"
  else if (score >= 16) band = "Outpatient — address weak dimensions"
  else if (score >= 11) band = "Admitted — significant work"
  else band = "Intensive care — start with critical findings"

  return { score, maxScore: 24 as const, counts, penalty, band }
}