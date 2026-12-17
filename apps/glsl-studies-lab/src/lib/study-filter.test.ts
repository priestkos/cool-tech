import { describe, expect, test } from "bun:test"
import { filterStudies } from "./study-filter"
import type { StudyEntry } from "./types"

const sample: StudyEntry[] = [
  {
    id: "animal/04",
    title: "Snow leopard fur",
    collection: "animal",
    kind: "Standalone",
    shaderPath: "shaders/animal-04.glsl",
    defaults: { uTime: 1 },
  },
  {
    id: "terrain/32",
    title: "Glacial shelf",
    collection: "terrain",
    kind: "Hosted",
    shaderPath: "shaders/terrain-32.glsl",
    defaults: { uTime: 1 },
  },
]

describe("filterStudies", () => {
  test("filters by collection", () => {
    const result = filterStudies(sample, "", "animal")
    expect(result.map((s) => s.id)).toEqual(["animal/04"])
  })

  test("filters by query tokens", () => {
    const result = filterStudies(sample, "glacial", "")
    expect(result.map((s) => s.id)).toEqual(["terrain/32"])
  })

  test("requires every token and treats blank queries as match-all", () => {
    expect(filterStudies(sample, "snow leopard", "").map((s) => s.id)).toEqual(["animal/04"])
    expect(filterStudies(sample, "snow terrain", "")).toEqual([])
    expect(filterStudies(sample, "   ", "")).toEqual(sample)
    expect(filterStudies(sample, "GLACIAL", "terrain").map((s) => s.id)).toEqual(["terrain/32"])
    expect(filterStudies(sample, "glacial", "animal")).toEqual([])
  })
})