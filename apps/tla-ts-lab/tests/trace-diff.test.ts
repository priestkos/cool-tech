import { describe, expect, test } from "bun:test"
import { changedKeys } from "../src/lib/trace-diff.ts"

describe("changedKeys", () => {
  test("detects updated variables", () => {
    expect(changedKeys({ count: "0" }, { count: "1" })).toEqual(["count"])
  })

  test("returns all keys on first step", () => {
    expect(changedKeys(undefined, { a: "1", b: "2" })).toEqual(["a", "b"])
  })
})