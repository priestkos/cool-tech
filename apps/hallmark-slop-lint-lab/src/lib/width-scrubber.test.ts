import { describe, expect, test } from "bun:test"
import type { LintFinding } from "./lint-types"
import {
  filterFindingsForWidth,
  parseFindingWidth,
  stripWidthPrefix,
} from "./width-scrubber"

const base: Omit<LintFinding, "evidence"> = {
  gate: "34",
  grade: "FAIL",
  tier: "floor",
  file: "index.html",
  line: 1,
  fix: "clip overflow",
}

describe("width scrubber", () => {
  test("parses render width tags", () => {
    expect(parseFindingWidth("[1280px] horizontal scroll")).toBe(1280)
    expect(parseFindingWidth("no width tag")).toBeNull()
    expect(stripWidthPrefix("[375px] wrapped controls")).toBe("wrapped controls")
  })

  test("keeps static findings at every width", () => {
    const findings: LintFinding[] = [
      { ...base, evidence: "static issue" },
      { ...base, evidence: "[1280px] wide issue" },
      { ...base, evidence: "[375px] narrow issue" },
    ]
    const at1280 = filterFindingsForWidth(findings, 1280)
    expect(at1280).toHaveLength(2)
    expect(at1280.some((f) => f.evidence.includes("wide"))).toBe(true)
    expect(at1280.some((f) => f.evidence.includes("narrow"))).toBe(false)
  })

  test("width tags are case sensitive and the gap may be empty", () => {
    expect(parseFindingWidth("[1280PX] wide")).toBeNull()
    expect(stripWidthPrefix("[1280PX] wide")).toBe("[1280PX] wide")
    expect(parseFindingWidth("[1280px]nospace")).toBe(1280)
    expect(stripWidthPrefix("[1280px]nospace")).toBe("nospace")
    expect(stripWidthPrefix("[1280px]   text")).toBe("text")
  })

  test("keeps untagged and matching widths and drops other tags", () => {
    const findings: LintFinding[] = [
      { ...base, evidence: "untagged" },
      { ...base, evidence: "[1280px] wide" },
      { ...base, evidence: "[375px] narrow" },
      { ...base, evidence: "[999px] other" },
    ]
    expect(filterFindingsForWidth(findings, 1280).map((item) => item.evidence)).toEqual([
      "untagged",
      "[1280px] wide",
    ])
  })
})