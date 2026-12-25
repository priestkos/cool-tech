import { describe, expect, test } from "bun:test"
import { Day, sunHeight } from "./day.ts"

const PLACE: [number, number, number] = [0.2, 0.6, -0.8]

describe("Day", () => {
  test("wraps hours into [0, 24) including negatives", () => {
    const day = new Day(PLACE, 15.5)
    day.set(24)
    expect(day.hours).toBe(0)
    day.set(-1)
    expect(day.hours).toBe(23)
    day.set(25.5)
    expect(day.hours).toBe(1.5)
  })

  test("formats the clock from hours and minutes", () => {
    const day = new Day(PLACE, 15.5)
    expect(day.clock).toBe("15:30")
    day.set(0)
    expect(day.clock).toBe("00:00")
    day.set(9.05)
    expect(day.clock).toBe("09:03")
  })

  test("does not advance unless the day is running", () => {
    const day = new Day(PLACE, 12)
    day.step(60)
    expect(day.hours).toBe(12)
    day.running = true
    day.step(60)
    expect(day.hours).toBeCloseTo(13, 10)
  })

  test("a running day of 24 minutes returns to the same hour", () => {
    const day = new Day(PLACE, 6)
    day.running = true
    day.step(24 * 60)
    expect(day.hours).toBeCloseTo(6, 10)
  })

  test("noon sun sits on the home meridian, elevated by the season", () => {
    const day = new Day([1, 0, 0], 12)
    const sun = day.sun
    expect(sun[0]).toBeGreaterThan(0.9)
    expect(sun[1]).toBeCloseTo(Math.sin(10 * Math.PI / 180), 10)
    expect(Math.abs(sun[2])).toBeLessThan(1e-10)
  })
})

describe("sunHeight", () => {
  test("is +90 when the sun is overhead and -90 when it is opposite", () => {
    expect(sunHeight([0, 1, 0], [0, 2, 0])).toBeCloseTo(90, 10)
    expect(sunHeight([0, 1, 0], [0, -3, 0])).toBeCloseTo(-90, 10)
    expect(sunHeight([1, 0, 0], [0, 1, 0])).toBeCloseTo(0, 10)
  })

  test("treats a zero vector as a unit fallback instead of NaN", () => {
    expect(Number.isFinite(sunHeight([0, 0, 0], [0, 1, 0]))).toBe(true)
  })
})
