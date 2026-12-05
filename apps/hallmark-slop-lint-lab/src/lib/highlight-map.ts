import type { LintFinding } from "@/lib/lint-types"
import { stripWidthPrefix } from "@/lib/width-scrubber"

const SELECTOR_PATTERNS: { re: RegExp; selector: string }[] = [
  { re: /\beyebrow\b/i, selector: ".eyebrow" },
  { re: /\bh1\b/i, selector: "h1" },
  { re: /\bh2\b/i, selector: "h2" },
  { re: /\bsection-label\b/i, selector: ".section-label" },
  { re: /\b\.hero\b/i, selector: ".hero" },
  { re: /\b\.card\b/i, selector: ".card" },
  { re: /\b#signup\b/i, selector: "#signup" },
  { re: /\b#demo-form\b/i, selector: "#demo-form" },
  { re: /\b\.subscribe\b/i, selector: ".subscribe" },
  { re: /\bfeature__icon\b/i, selector: ".icon" },
  { re: /\bemoji\b/i, selector: ".icon" },
  { re: /\bmin-h-screen\b|100vh\b/i, selector: ".hero" },
  { re: /\bgradient\b/i, selector: "h1" },
]

export function selectorForFinding(finding: LintFinding): string | null {
  const evidence = stripWidthPrefix(finding.evidence)
  for (const { re, selector } of SELECTOR_PATTERNS) {
    if (re.test(evidence)) return selector
  }
  return null
}

export function selectorsForFindings(findings: LintFinding[]): string[] {
  const out = new Set<string>()
  for (const finding of findings) {
    const sel = selectorForFinding(finding)
    if (sel) out.add(sel)
  }
  return [...out]
}