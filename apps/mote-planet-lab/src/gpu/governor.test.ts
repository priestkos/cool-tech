import { describe, expect, test } from "bun:test"
import { Governor } from "./governor.ts"

describe("Governor", () => {
  test("starts at the requested family cap", () => {
    expect(new Governor(384).families).toBe(384)
  })

  test("ignores impossible frame gaps when learning the screen beat", () => {
    const governor = new Governor(384)
    for (let i = 0; i < 80; i++) governor.tick(1)
    for (let i = 0; i < 80; i++) governor.tick(120)
    governor.hear(8, 384, true, 0)
    expect(governor.families).toBeGreaterThan(32)
  })

  test("learns a 60 Hz beat and still makes a floor of families", () => {
    const governor = new Governor(384)
    for (let i = 0; i < 60; i++) governor.tick(1000 / 60)
    for (let i = 0; i < 20; i++) governor.hear(20, 384, true, 0)
    expect(governor.families).toBeGreaterThanOrEqual(32)
    expect(governor.families).toBeLessThanOrEqual(384)
  })

  test("late ground on screen keeps at least the seen-making budget", () => {
    const governor = new Governor(384)
    for (let i = 0; i < 60; i++) governor.tick(1000 / 60)
    for (let i = 0; i < 30; i++) governor.hear(40, 384, true, 0.5)
    expect(governor.families).toBeGreaterThan(32)
  })

  test("never asks for more families than the frame allows", () => {
    const governor = new Governor(48)
    for (let i = 0; i < 40; i++) governor.hear(4, 48, true, 1)
    expect(governor.families).toBeLessThanOrEqual(48)
  })
})
