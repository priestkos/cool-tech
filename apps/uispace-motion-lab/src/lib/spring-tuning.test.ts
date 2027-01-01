import { describe, expect, test } from "bun:test"
import { applySpringTuning, defaultSpring } from "./spring-tuning"

function mockHost() {
  const props = new Map<string, string>()
  return {
    style: {
      setProperty: (name: string, value: string) => props.set(name, value),
      getPropertyValue: (name: string) => props.get(name) ?? "",
    },
  }
}

describe("applySpringTuning", () => {
  test("sets motion tokens on host element", () => {
    const host = mockHost()
    applySpringTuning(host, defaultSpring, false)
    expect(host.style.getPropertyValue("--us-motion-scale")).not.toBe("")
    expect(host.style.getPropertyValue("--us-motion-bounce")).not.toBe("")
  })

  test("forces zero motion when reduced", () => {
    const host = mockHost()
    applySpringTuning(host, defaultSpring, true)
    expect(host.style.getPropertyValue("--us-motion-scale")).toBe("0")
  })
})