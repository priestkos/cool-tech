import { describe, expect, test } from "bun:test"
import { prettyJson } from "./format-json"
import { parseSpecText } from "./parse-spec"
import { SAMPLE_SCENARIOS } from "./samples"

describe("parseSpecText", () => {
  test("accepts a valid sample spec", () => {
    const text = prettyJson(SAMPLE_SCENARIOS[0]!.input)
    const result = parseSpecText(text)
    expect(result.ok).toBe(true)
  })

  test("rejects invalid JSON", () => {
    const result = parseSpecText("{not json")
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.message).toContain("JSON")
  })
})