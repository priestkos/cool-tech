import { describe, expect, test } from "bun:test"
import { buildDemoUrl } from "./vendor-url"

describe("vendor url", () => {
  const index = `${import.meta.env.BASE_URL ?? "/"}vendor/stained-glass-game-vfx/index.html`

  test("buildDemoUrl includes optional query flags", () => {
    expect(buildDemoUrl({ manual: true, webgl: true })).toBe(`${index}?manual=&webgl=`)
  })

  test("omits the query when flags are absent or false", () => {
    expect(buildDemoUrl()).toBe(index)
    expect(buildDemoUrl({ manual: false, webgl: false })).toBe(index)
    expect(buildDemoUrl({ manual: true })).toBe(`${index}?manual=`)
  })
})