import { describe, expect, test } from "bun:test"
import { FIELD_BYTES, RADIUS, ROOM, largestRoom, roomOf } from "./ground.ts"

describe("ground store sizing", () => {
  test("reads the world radius and brick size from field.wgsl", () => {
    expect(RADIUS).toBe(6_371_000)
    expect(FIELD_BYTES).toBe(3430 * 4)
  })

  test("roomOf scales every store by the same share", () => {
    expect(roomOf(1)).toEqual(ROOM)
    expect(roomOf(0.5)).toEqual({
      families: Math.round(ROOM.families * 0.5),
      fields: Math.round(ROOM.fields * 0.5),
      chunks: Math.round(ROOM.chunks * 0.5),
    })
  })

  test("largestRoom shrinks on a small card and never reports a negative share", () => {
    const small = largestRoom({
      maxStorageBufferBindingSize: 128 * 1024 * 1024,
      maxBufferSize: 256 * 1024 * 1024,
    } as GPUSupportedLimits)
    const large = largestRoom({
      maxStorageBufferBindingSize: 2 * 1024 * 1024 * 1024,
      maxBufferSize: 2 * 1024 * 1024 * 1024,
    } as GPUSupportedLimits)
    expect(small).toBeGreaterThanOrEqual(0)
    expect(small).toBeLessThan(large)
    expect(Math.round(small * 10)).toBe(small * 10)
  })
})
