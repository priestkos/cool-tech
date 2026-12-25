import { describe, expect, test } from "bun:test"
import { PAGE_SPLATS, marbleField } from "./marbles.ts"

describe("marbleField", () => {
  test("always places the centre marble, even when few splats are asked for", () => {
    const field = marbleField(0)
    expect(field).toHaveLength(1)
    expect(field[0]?.centre).toEqual([0, 3.2, 0])
    expect(field[0]?.kind).toBe(0)
    expect(field[0]?.edge).toBeGreaterThanOrEqual(1)
  })

  test("grows the field as the splat budget grows", () => {
    const small = marbleField(PAGE_SPLATS)
    const large = marbleField(PAGE_SPLATS * 400)
    expect(large.length).toBeGreaterThan(small.length)
    for (const marble of large) {
      expect(marble.radius).toBeGreaterThan(0)
      expect(marble.edge).toBeGreaterThanOrEqual(1)
      expect(marble.edge).toBeLessThanOrEqual(16)
      expect(marble.kind).toBeGreaterThanOrEqual(0)
    }
  })

  test("is deterministic for the same splat count", () => {
    expect(marbleField(10_000)).toEqual(marbleField(10_000))
  })
})
