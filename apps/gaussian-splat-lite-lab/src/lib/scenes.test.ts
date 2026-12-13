import { describe, expect, test } from "bun:test"
import { BUNDLED_SCENES, getBundledScene } from "./scenes"

describe("bundled scenes", () => {
  test("lists ply and streaming rad samples", () => {
    expect(BUNDLED_SCENES.length).toBeGreaterThanOrEqual(2)
    expect(BUNDLED_SCENES.some((s) => s.mode === "streaming" && s.format === "rad")).toBe(true)
  })

  test("getBundledScene resolves ids", () => {
    expect(getBundledScene("orbital-ply")?.format).toBe("ply")
    expect(getBundledScene("missing" as never)).toBeUndefined()
  })
})