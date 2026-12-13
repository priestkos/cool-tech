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
    expect(r.counts.noticeable).toBe(1)
    expect(r.counts.minor).toBe(1)
  })

  test("band edges stay on the 0–24 scale", () => {
    expect(computeSlopScore([finding("minor"), finding("minor"), finding("minor")])).toMatchObject({
      score: 21,
      band: "Discharged — minor polish",
    })
    expect(computeSlopScore([finding("critical"), finding("critical")])).toMatchObject({
      score: 16,
      band: "Outpatient — address weak dimensions",
    })
    expect(
      computeSlopScore([
        finding("critical"),
        finding("critical"),
        finding("critical"),
        finding("minor"),
      ]),
    ).toMatchObject({
      score: 11,
      band: "Admitted — significant work",
    })
    expect(
      computeSlopScore([
        finding("critical"),
        finding("critical"),
        finding("critical"),
        finding("minor"),
        finding("minor"),
      ]),
    ).toMatchObject({
      score: 10,
      band: "Intensive care — start with critical findings",
    })
  })

  test("floors at 0 when penalties exceed the scale", () => {
    const r = computeSlopScore(Array.from({ length: 8 }, () => finding("critical")))
    expect(r.score).toBe(0)
    expect(r.penalty).toBe(32)
    expect(r.band).toBe("Intensive care — start with critical findings")
  })
})