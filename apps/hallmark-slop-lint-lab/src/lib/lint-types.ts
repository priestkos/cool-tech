export type LintGrade =
  | "FAIL"
  | "REFLEX"
  | "WARN"
  | "WAIVED"
  | "ANSWERED"
  | "DISMISSED"
  | "NOTE"
  | "WAIVER"

export type LintTier = "floor" | "reflex" | "finish" | "ledger"

export type LintFinding = {
  gate: string
  grade: LintGrade
  tier: LintTier
  file: string
  line: number
  evidence: string
  fix: string
}

export type LintSummary = {
  fails: number
  reflex: number
  warns: number
  waived?: number
  rejected?: number
  answered?: number
  dismissed?: number
  notes?: number
  files: number
  render: string
  kept?: string
  before?: string
}

export type LintReport = {
  summary: LintSummary
  findings: LintFinding[]
}

export type FixtureId = "sloppy" | "cleaned"

export const HALLMARK_VIEWPORT_WIDTHS = [320, 375, 414, 768, 1024, 1280, 1440, 1920] as const

export type ViewportWidth = (typeof HALLMARK_VIEWPORT_WIDTHS)[number]