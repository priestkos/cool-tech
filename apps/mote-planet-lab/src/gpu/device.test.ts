import { describe, expect, test } from "bun:test"
import { builtInHint } from "./device.ts"

describe("builtInHint", () => {
  test("stays empty unless the offered card is Intel or AMD", () => {
    expect(builtInHint("nvidia", true)).toBe("")
    expect(builtInHint("", false)).toBe("")
    expect(builtInHint("apple", true)).toBe("")
  })

  test("warns that a laptop may be on the built-in GPU", () => {
    const intel = builtInHint("intel", false)
    expect(intel).toContain("built-in")
    expect(intel).not.toContain("Windows")
    const amd = builtInHint("amd", true)
    expect(amd).toContain("built-in")
    expect(amd).toContain("High performance")
  })
})
