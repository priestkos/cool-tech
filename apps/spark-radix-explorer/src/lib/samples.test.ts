import { describe, expect, test } from "bun:test"
import { SCENE_CATALOG } from "./samples"

describe("sample urls", () => {
  test("vendored scenes use the vite base and streamed scenes stay absolute", () => {
    const base = import.meta.env.BASE_URL ?? "/"
    const vendored = SCENE_CATALOG.filter((scene) => scene.kind === "vendored")
    expect(vendored.map((scene) => scene.url)).toEqual([
      `${base}samples/sparkling_water.spz`,
      `${base}samples/a_cute_cat_float32.spz`,
    ])
    const streamed = SCENE_CATALOG.filter((scene) => scene.kind === "streamed")
    expect(streamed.every((scene) => scene.url.startsWith("https://"))).toBe(true)
  })
})
