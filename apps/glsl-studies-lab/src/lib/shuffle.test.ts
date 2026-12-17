import { describe, expect, test } from "bun:test"
import { pickRandomStudy, randomIndex } from "./shuffle"
import type { StudyEntry } from "./types"

const pool: StudyEntry[] = [
  {
    id: "a/01",
    title: "A",
    collection: "a",
    kind: "Standalone",
    shaderPath: "x",
    defaults: {},
  },
  {
    id: "b/02",
    title: "B",
    collection: "b",
    kind: "Standalone",
    shaderPath: "y",
    defaults: {},
  },
]

describe("shuffle", () => {
  test("randomIndex stays in range", () => {
    let i = 0
    const values = [3, 7, 11, 19, 23]
    const idx = randomIndex(5, () => values[i++] ?? 99)
    expect(idx).toBeGreaterThanOrEqual(0)
    expect(idx).toBeLessThan(5)
  })

  test("pickRandomStudy avoids current when possible", () => {
    let n = 0
    const pick = pickRandomStudy(pool, "a/01", () => (n++ === 0 ? 0 : 1) * 0x10000000)
    expect(pick?.id).toBe("b/02")
  })

  test("does not draw when the pool is empty or a single study", () => {
    expect(randomIndex(0, () => { throw new Error("drew") })).toBe(0)
    expect(randomIndex(1, () => { throw new Error("drew") })).toBe(0)
    expect(pickRandomStudy([], null, () => { throw new Error("drew") })).toBeNull()
    expect(pickRandomStudy([pool[0]!], "a/01", () => { throw new Error("drew") })?.id).toBe("a/01")
  })

  test("rejects a sample in the biased tail of the uint32 range", () => {
    const draws = [0xffffffff, 5]
    let i = 0
    expect(randomIndex(3, () => draws[i++]!)).toBe(2)
    expect(i).toBe(2)
  })

  test("falls back to the full pool when every study is the current one", () => {
    const twins = [pool[0]!, { ...pool[0]! }]
    const pick = pickRandomStudy(twins, "a/01", () => 0)
    expect(pick?.id).toBe("a/01")
  })
})