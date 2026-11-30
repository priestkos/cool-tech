import { describe, expect, test } from "bun:test"
import { parseSeedInput } from "./seed"

describe("parseSeedInput", () => {
  test("parses the same way as the seed field", () => {
    expect(parseSeedInput("")).toBe(0)
    expect(parseSeedInput("0")).toBe(0)
    expect(parseSeedInput("7")).toBe(7)
    expect(parseSeedInput("12abc")).toBe(12)
    expect(parseSeedInput("-3")).toBe(-3)
    expect(parseSeedInput(" 8")).toBe(8)
    expect(parseSeedInput("nope")).toBe(0)
  })
})
