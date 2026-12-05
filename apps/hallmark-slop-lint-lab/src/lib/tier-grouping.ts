import type { LintFinding } from "@/lib/lint-types"

export type TierBucket = "floor" | "reflex" | "finish"

export type GroupedFindings = Record<TierBucket, LintFinding[]>

const FINISH_GRADES = new Set(["WARN", "ANSWERED", "DISMISSED", "NOTE"])

export function bucketForFinding(finding: LintFinding): TierBucket {
  if (finding.grade === "FAIL") return "floor"
  if (finding.grade === "REFLEX" || finding.tier === "reflex") return "reflex"
  if (finding.tier === "finish" || FINISH_GRADES.has(finding.grade)) return "finish"
  if (finding.tier === "floor") return "floor"
  return "finish"
}

export function groupFindingsByTier(findings: LintFinding[]): GroupedFindings {
  const grouped: GroupedFindings = { floor: [], reflex: [], finish: [] }
  for (const finding of findings) {
    grouped[bucketForFinding(finding)].push(finding)
  }
  return grouped
}