import { describe, expect, test } from "bun:test"
import { changedKeys, stateKeys } from "../src/lib/trace-diff.ts"
import { getPreset } from "../src/lib/presets.ts"

describe("changedKeys", () => {
  test("detects updated variables", () => {
    expect(changedKeys({ count: "0" }, { count: "1" })).toEqual(["count"])
  })

  test("returns all keys on first step", () => {
    expect(changedKeys(undefined, { a: "1", b: "2" })).toEqual(["a", "b"])
  })

  test("includes added and removed keys and sorts the result", () => {
    expect(changedKeys({ b: "1", a: "1" }, { c: "2", a: "1" })).toEqual(["b", "c"])
    expect(changedKeys({ z: "1", m: "1" }, { z: "1", m: "1" })).toEqual([])
  })

  test("stateKeys sorts independently of insertion order", () => {
    expect(stateKeys({ z: "1", a: "2" })).toEqual(["a", "z"])
  })
})

describe("getPreset", () => {
  test("returns a known preset and ignores an unknown id", () => {
    expect(getPreset("counter")?.fileName).toBe("counter.ts")
    expect(getPreset("missing")).toBeUndefined()
  })
})
