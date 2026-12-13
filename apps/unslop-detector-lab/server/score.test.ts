import { describe, expect, test } from "bun:test"
import { computeSlopScore } from "./score.ts"
import type { DetectorFinding } from "./types.ts"

function finding(severity: DetectorFinding["severity"], rule = "test-rule"): DetectorFinding {
  return {
    rule,
    family: "looks-generated",
    severity,
    file: "x.tsx",
    line: 1,
    snippet: "x",
    message: "m",
    fix: "f",
  }
}

describe("computeSlopScore", () => {
  test("starts at 24 with no findings", () => {
    const r = computeSlopScore([])
    expect(r.score).toBe(24)
    expect(r.band).toContain("Discharged")
  })

  test("weights severities", () => {
    const r = computeSlopScore([
      finding("critical"),
      finding("noticeable"),
      finding("minor"),
    ])
    expect(r.score).toBe(24 - 4 - 2 - 1)
    expect(r.counts.critical).toBe(1)
  })
})