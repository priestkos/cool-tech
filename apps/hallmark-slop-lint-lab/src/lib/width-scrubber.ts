import type { LintFinding, ViewportWidth } from "./lint-types"

const WIDTH_PREFIX = /^\[(\d+)px\]\s*/

export function parseFindingWidth(evidence: string): number | null {
  const match = WIDTH_PREFIX.exec(evidence)
  if (!match) return null
  return Number(match[1])
}

export function stripWidthPrefix(evidence: string): string {
  return evidence.replace(WIDTH_PREFIX, "")
}

export function filterFindingsForWidth(
  findings: LintFinding[],
  width: ViewportWidth,
): LintFinding[] {
  return findings.filter((finding) => {
    const tagged = parseFindingWidth(finding.evidence)
    if (tagged === null) return true
    return tagged === width
  })
}