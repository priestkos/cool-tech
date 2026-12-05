import { describe, expect, test } from "bun:test"
import type { LintFinding } from "./lint-types"
import { groupFindingsByTier } from "./tier-grouping"

function finding(partial: Partial<LintFinding> & Pick<LintFinding, "grade" | "tier">): LintFinding {
  return {
    gate: "1",
    file: "index.html",
    line: 1,
    evidence: "test",
    fix: "fix",
    ...partial,
  }
}

describe("tier grouping", () => {
  test("splits floor, reflex, and finish grades", () => {
    const grouped = groupFindingsByTier([
      finding({ grade: "FAIL", tier: "floor" }),
      finding({ grade: "REFLEX", tier: "reflex" }),
      finding({ grade: "WARN", tier: "finish" }),
    ])
    expect(grouped.floor).toHaveLength(1)
    expect(grouped.reflex).toHaveLength(1)
    expect(grouped.finish).toHaveLength(1)
  })
})