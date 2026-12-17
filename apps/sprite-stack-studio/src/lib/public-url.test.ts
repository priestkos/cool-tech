import { describe, expect, test } from "bun:test"
import { publicUrl } from "./public-url"

describe("publicUrl", () => {
  test("prefixes the vite base and strips one leading slash", () => {
    const base = import.meta.env.BASE_URL ?? "/"
    expect(publicUrl("diagram-design/manifest.json")).toBe(`${base}diagram-design/manifest.json`)
    expect(publicUrl("/diagram-design/manifest.json")).toBe(`${base}diagram-design/manifest.json`)
  })
})
