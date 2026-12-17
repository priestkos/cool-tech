import { describe, expect, test } from "bun:test"
import { CLIPS, clipUrl } from "./clips"

describe("clipUrl", () => {
  test("prefixes each clip with the vite base", () => {
    const base = import.meta.env.BASE_URL ?? "/"
    expect(clipUrl(CLIPS["rubloff-1s"])).toBe(`${base}clips/rubloff-1s.asog`)
    expect(clipUrl(CLIPS["rubloff-6s"])).toBe(`${base}clips/rubloff-6s.asog`)
  })
})
