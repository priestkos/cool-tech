import { describe, expect, test } from "bun:test"
import { buildDemoUrl } from "./vendor-url"

describe("vendor url", () => {
  test("buildDemoUrl includes optional query flags", () => {
    const url = buildDemoUrl({ manual: true, webgl: true })
    expect(url).toContain("/vendor/stained-glass-game-vfx/index.html?")
    expect(url).toContain("manual")
    expect(url).toContain("webgl")
  })
})