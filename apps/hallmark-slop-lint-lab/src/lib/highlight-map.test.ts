import { describe, expect, test } from "bun:test"
import type { LintFinding } from "./lint-types"
import { selectorForFinding, selectorsForFindings } from "./highlight-map"

function finding(partial: Partial<LintFinding> & Pick<LintFinding, "gate" | "evidence">): LintFinding {
  return {
    grade: "FAIL",
    tier: "floor",
    file: "index.html",
    line: 1,
    fix: "fix",
    ...partial,
  }
}

describe("selectorForFinding", () => {
  test("gate map wins over evidence", () => {
    expect(selectorForFinding(finding({ gate: "2a", evidence: "foo.card" }))).toBe("h1")
    expect(selectorForFinding(finding({ gate: "0", evidence: "foo.card" }))).toBe(".card")
  })

  test("unknown gates fall through after the width prefix", () => {
    expect(selectorForFinding(finding({ gate: "0", evidence: "[375px] eyebrow label" }))).toBe(
      ".eyebrow",
    )
    expect(selectorForFinding(finding({ gate: "0", evidence: "[375px]eyebrow" }))).toBe(".eyebrow")
  })

  test("the first evidence rule wins", () => {
    expect(selectorForFinding(finding({ gate: "0", evidence: "h1 gradient" }))).toBe("h1")
    expect(selectorForFinding(finding({ gate: "0", evidence: "emoji 100vh" }))).toBe(".icon")
  })

  test("hero height matches 100vh without a leading word boundary", () => {
    expect(selectorForFinding(finding({ gate: "0", evidence: "100vh" }))).toBe(".hero")
    expect(selectorForFinding(finding({ gate: "0", evidence: "min-h-screen" }))).toBe(".hero")
    expect(selectorForFinding(finding({ gate: "0", evidence: "x100vh" }))).toBe(".hero")
    expect(selectorForFinding(finding({ gate: "0", evidence: "100vhx" }))).toBeNull()
  })

  test("unknown evidence returns null", () => {
    expect(selectorForFinding(finding({ gate: "0", evidence: "nothing here" }))).toBeNull()
  })
})

describe("selectorsForFindings", () => {
  test("drops nulls, dedupes, and keeps first-seen order", () => {
    expect(
      selectorsForFindings([
        finding({ gate: "2a", evidence: "foo.card" }),
        finding({ gate: "2a", evidence: "again" }),
        finding({ gate: "0", evidence: "nothing here" }),
      ]),
    ).toEqual(["h1"])
    expect(
      selectorsForFindings([
        finding({ gate: "54", evidence: "x" }),
        finding({ gate: "2a", evidence: "y" }),
        finding({ gate: "54", evidence: "z" }),
      ]),
    ).toEqual([".eyebrow", "h1"])
    expect(selectorsForFindings([])).toEqual([])
  })
})
