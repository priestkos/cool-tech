import { describe, expect, test } from "bun:test"
import { findingsToSarif } from "./sarif.ts"
import type { DetectorFinding, UpstreamRule } from "./types.ts"

function rule(id: string, severity: UpstreamRule["severity"]): UpstreamRule {
  return {
    id,
    severity,
    family: "looks-generated",
    message: `${id} message`,
    fix: `${id} fix`,
    stacks: "all",
    platforms: "all",
  }
}

function finding(
  partial: Partial<DetectorFinding> & Pick<DetectorFinding, "rule" | "file" | "severity">,
): DetectorFinding {
  return {
    family: "looks-generated",
    line: 12,
    snippet: "bg-gradient",
    message: "gradient",
    fix: "use a flat color",
    ...partial,
  }
}

describe("findingsToSarif", () => {
  test("maps severities, rule index, and scanned file count", () => {
    const rules = [rule("gradient-fill", "noticeable"), rule("emoji-icon", "minor")]
    const report = findingsToSarif(
      [
        finding({ rule: "gradient-fill", file: "App.tsx", severity: "noticeable" }),
        finding({ rule: "emoji-icon", file: "App.tsx", severity: "minor", line: 3 }),
      ],
      rules,
      4,
    )

    expect(report.version).toBe("2.1.0")
    const run = report.runs[0]!
    expect(run.properties).toEqual({ filesScanned: 4 })
    expect(run.tool.driver.rules.map((item) => item.defaultConfiguration.level)).toEqual([
      "warning",
      "note",
    ])
    expect(run.results.map((item) => [item.ruleId, item.ruleIndex, item.level, item.locations[0]?.physicalLocation.region.startLine])).toEqual([
      ["gradient-fill", 0, "warning", 12],
      ["emoji-icon", 1, "note", 3],
    ])
  })

  test("encodes path segments and absolute file URIs", () => {
    const rules = [rule("critical-copy", "critical")]
    const report = findingsToSarif(
      [
        finding({
          rule: "critical-copy",
          severity: "critical",
          file: "src/Hero Card.tsx",
        }),
        finding({
          rule: "missing",
          severity: "critical",
          file: "/tmp/foo bar.tsx",
        }),
      ],
      rules,
      1,
    )
    const results = report.runs[0]!.results
    expect(results[0]?.locations[0]?.physicalLocation.artifactLocation.uri).toBe(
      "src/Hero%20Card.tsx",
    )
    expect(results[0]?.level).toBe("error")
    expect(results[1]?.ruleIndex).toBeUndefined()
    expect(results[1]?.locations[0]?.physicalLocation.artifactLocation.uri).toBe(
      "file:///tmp/foo%20bar.tsx",
    )
  })

  test("encodes reserved characters in relative paths", () => {
    const report = findingsToSarif(
      [finding({ rule: "gradient-fill", severity: "minor", file: "a?b#c.tsx" })],
      [rule("gradient-fill", "minor")],
      1,
    )
    expect(
      report.runs[0]?.results[0]?.locations[0]?.physicalLocation.artifactLocation.uri,
    ).toBe("a%3Fb%23c.tsx")
  })
})
