import { describe, expect, mock, test } from "bun:test"
import type { LintFinding } from "./lint-types"
import * as tierGrouping from "./tier-grouping"
import * as widthScrubber from "./width-scrubber"

mock.module("@/lib/tier-grouping", () => tierGrouping)
mock.module("@/lib/width-scrubber", () => widthScrubber)

const { formatAuditLine, formatAuditReport } = await import("./audit-report")

function finding(partial: Partial<LintFinding> & Pick<LintFinding, "grade" | "tier">): LintFinding {
  return {
    gate: "1",
    file: "index.html",
    line: 1,
    evidence: "evidence",
    fix: "fix",
    ...partial,
  }
}

describe("formatAuditReport", () => {
  test("empty findings return an empty string", () => {
    expect(formatAuditReport([])).toBe("")
  })

  test("a single fail stays in the floor section", () => {
    const report = formatAuditReport([
      finding({ grade: "FAIL", tier: "floor", evidence: "boom", fix: "repair" }),
    ])
    expect(report.startsWith("## Floor")).toBe(true)
    expect(report).not.toContain("## Reflex")
    expect(report).not.toContain("## Finish")
  })

  test("prints grade, gate, location, stripped evidence, and fix", () => {
    const line = formatAuditLine(
      finding({
        grade: "FAIL",
        tier: "floor",
        gate: "34",
        file: "index.html",
        line: 12,
        evidence: "[1280px] horizontal scroll",
        fix: "clip overflow",
      }),
    )
    expect(line).toBe("FAIL 34 index.html:12 horizontal scroll | fix: clip overflow")
  })

  test("orders floor, reflex, then finish with one blank line between", () => {
    const report = formatAuditReport([
      finding({
        grade: "WARN",
        tier: "floor",
        gate: "9",
        file: "b.html",
        line: 4,
        evidence: "note",
        fix: "later",
      }),
      finding({
        grade: "FAIL",
        tier: "finish",
        gate: "2a",
        file: "a.html",
        line: 3,
        evidence: "[1280px] horizontal scroll",
        fix: "clip",
      }),
      finding({
        grade: "REFLEX",
        tier: "floor",
        gate: "6a",
        file: "a.html",
        line: 8,
        evidence: "hero",
        fix: "tighten",
      }),
    ])
    expect(report).toBe(
      [
        "## Floor",
        "FAIL 2a a.html:3 horizontal scroll | fix: clip",
        "",
        "## Reflex",
        "REFLEX 6a a.html:8 hero | fix: tighten",
        "",
        "## Finish",
        "WARN 9 b.html:4 note | fix: later",
      ].join("\n"),
    )
    expect(report.endsWith("\n")).toBe(false)
    expect(report).not.toContain("[1280px]")
  })
})
