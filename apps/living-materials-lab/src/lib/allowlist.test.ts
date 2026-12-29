import { describe, expect, test } from "bun:test"
import { isEnvironmentId, isFieldToggleId, isFormOptionId, isMaterialTypeId } from "./allowlist.ts"

describe("allowlists", () => {
  test("rejects unknown ids", () => {
    expect(isFormOptionId("nope")).toBe(false)
    expect(isMaterialTypeId("__proto__")).toBe(false)
    expect(isEnvironmentId("javascript:")).toBe(false)
    expect(isFieldToggleId("constructor")).toBe(false)
  })

  test("accepts known ids", () => {
    expect(isFormOptionId("text")).toBe(true)
    expect(isMaterialTypeId("crystal")).toBe(true)
    expect(isEnvironmentId("dusk")).toBe(true)
    expect(isFieldToggleId("touch")).toBe(true)
  })
})