import type { LintFinding } from "@/lib/lint-types"

/** Static gate → selector map (no user-controlled CSS). */
const GATE_SELECTOR: Record<string, string> = {
  "2a": "h1",
  "6a": ".hero",
  "10a": ".card",
  "19": "h1",
  "30a": ".icon",
  "54": ".eyebrow",
  "55": "h2",
  "56": ".hero",
}

const EVIDENCE_SELECTOR: { re: RegExp; selector: string }[] = [
  { re: /\beyebrow\b/i, selector: ".eyebrow" },
  { re: /\bh1\b/i, selector: "h1" },
  { re: /\bh2\b/i, selector: "h2" },
  { re: /\bsection-label\b/i, selector: ".section-label" },
  { re: /\b\.hero\b/i, selector: ".hero" },
  { re: /\b\.card\b/i, selector: ".card" },
  { re: /\b#signup\b/i, selector: "#signup" },
  { re: /\b#demo-form\b/i, selector: "#demo-form" },
  { re: /\b\.subscribe\b/i, selector: ".subscribe" },
  { re: /\bemoji\b/i, selector: ".icon" },
  { re: /\bmin-h-screen\b|100vh\b/i, selector: ".hero" },
  { re: /\bgradient\b/i, selector: "h1" },
]

export function selectorForFinding(finding: LintFinding): string | null {
  const byGate = GATE_SELECTOR[finding.gate]
  if (byGate) return byGate
  const evidence = finding.evidence.replace(/^\[\d+px\]\s*/, "")
  for (const { re, selector } of EVIDENCE_SELECTOR) {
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