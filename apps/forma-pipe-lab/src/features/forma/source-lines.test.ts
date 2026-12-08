import { describe, expect, test } from "bun:test"
import { normalizeSourceLines } from "./source-lines"

describe("normalizeSourceLines", () => {
  test("skips comments and blank lines", () => {
    expect(normalizeSourceLines("\n# note\n\npart = a\n")).toEqual(["part = a"])
  })

  test("appends a trimmed continuation with a single space", () => {
    expect(normalizeSourceLines("part = fn(a\n  | b) | c\n")).toEqual(["part = fn(a | b) | c"])
  })

  test("a continuation after a skipped comment or blank still joins the previous kept line", () => {
    expect(normalizeSourceLines("part = a\n# comment\n\n  | b\n")).toEqual(["part = a | b"])
  })
})
