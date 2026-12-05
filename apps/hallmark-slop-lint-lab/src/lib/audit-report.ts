import type { LintFinding } from "@/lib/lint-types"
import { groupFindingsByTier } from "@/lib/tier-grouping"
import { stripWidthPrefix } from "@/lib/width-scrubber"

export function formatAuditLine(finding: LintFinding): string {
  const evidence = stripWidthPrefix(finding.evidence)
  return `${finding.grade} ${finding.gate} ${finding.file}:${finding.line} ${evidence} | fix: ${finding.fix}`
}

export function formatAuditReport(findings: LintFinding[]): string {
  const grouped = groupFindingsByTier(findings)
  const sections: string[] = []
  const labels: Record<keyof typeof grouped, string> = {
    floor: "Floor",
    reflex: "Reflex",
    finish: "Finish",
  }
  for (const key of ["floor", "reflex", "finish"] as const) {
    const list = grouped[key]
    if (!list.length) continue
    sections.push(`## ${labels[key]}`)
    for (const finding of list) {
      sections.push(formatAuditLine(finding))
    }
    sections.push("")
  }
  return sections.join("\n").trim()
}