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
})