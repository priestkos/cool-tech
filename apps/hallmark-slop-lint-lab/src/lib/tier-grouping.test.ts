import { describe, expect, test } from "bun:test"
import type { LintFinding } from "./lint-types"
import { bucketForFinding, groupFindingsByTier } from "./tier-grouping"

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

  test("FAIL is floor even when the tier says otherwise", () => {
    expect(bucketForFinding(finding({ grade: "FAIL", tier: "finish" }))).toBe("floor")
    expect(bucketForFinding(finding({ grade: "FAIL", tier: "reflex" }))).toBe("floor")
  })

  test("REFLEX is reflex even when the tier is floor", () => {
    expect(bucketForFinding(finding({ grade: "REFLEX", tier: "floor" }))).toBe("reflex")
  })

  test("WARN checks reflex tier before finish grades", () => {
    expect(bucketForFinding(finding({ grade: "WARN", tier: "reflex" }))).toBe("reflex")
    expect(bucketForFinding(finding({ grade: "WARN", tier: "floor" }))).toBe("finish")
  })

  test("NOTE on a floor tier is finish", () => {
    expect(bucketForFinding(finding({ grade: "NOTE", tier: "floor" }))).toBe("finish")
  })

  test("WAIVED is not a finish grade", () => {
    expect(bucketForFinding(finding({ grade: "WAIVED", tier: "floor" }))).toBe("floor")
    expect(bucketForFinding(finding({ grade: "WAIVED", tier: "ledger" }))).toBe("finish")
  })

  test("an empty list has three empty buckets", () => {
    const grouped = groupFindingsByTier([])
    expect(grouped.floor).toEqual([])
    expect(grouped.reflex).toEqual([])
    expect(grouped.finish).toEqual([])
  })
})