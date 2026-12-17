import { describe, expect, test } from "bun:test"
import { getCatalog, listCollections, listStudies, resolveShaderUrl } from "./catalog"

describe("catalog assembly", () => {
  test("loads vendored study catalog", () => {
    const catalog = getCatalog()
    expect(catalog.upstreamCommit).toBe("1dd7db63d48a661fd8d94471dfb5574ec6803c52")
    expect(catalog.studyCount).toBeGreaterThan(100)
    expect(listStudies()).toHaveLength(catalog.studyCount)
  })

  test("exposes many collections", () => {
    const collections = listCollections(listStudies())
    expect(collections.length).toBeGreaterThan(10)
    expect(collections).toContain("animal")
    expect(collections).toContain("terrain")
  })
})

describe("resolveShaderUrl", () => {
  test("prefixes the vite base and strips one leading slash", () => {
    const base = import.meta.env.BASE_URL
    expect(resolveShaderUrl("shaders/animal-04.glsl")).toBe(`${base}shaders/animal-04.glsl`)
    expect(resolveShaderUrl("/shaders/animal-04.glsl")).toBe(`${base}shaders/animal-04.glsl`)
  })
})