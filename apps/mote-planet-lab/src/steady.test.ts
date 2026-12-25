import { describe, expect, test } from "bun:test"
import { Steady } from "./steady.ts"

describe("Steady", () => {
  test("passes a hitch or a non-positive gap through, capped at 0.1s", () => {
    const clock = new Steady()
    expect(clock.next(0.2)).toBe(0.1)
    expect(clock.next(0)).toBe(0)
    expect(clock.next(-0.5)).toBe(0)
    expect(clock.next(0.06)).toBeGreaterThan(0)
  })

  test("smooths ordinary frame gaps instead of following each one", () => {
    const clock = new Steady()
    const first = clock.next(1 / 60)
    const slower = clock.next(1 / 30)
    expect(first).toBeGreaterThan(0)
    expect(slower).toBeGreaterThan(first)
    expect(slower).toBeLessThan(1 / 30)
  })

  test("a hitch clears the leftover so the next short frame is not paid twice", () => {
    const clock = new Steady()
    clock.next(1 / 40)
    clock.next(1 / 40)
    const afterHitch = clock.next(0.08)
    expect(afterHitch).toBe(0.08)
    const resumed = clock.next(1 / 60)
    expect(resumed).toBeGreaterThan(0)
    expect(resumed).toBeLessThan(0.06)
  })
})
