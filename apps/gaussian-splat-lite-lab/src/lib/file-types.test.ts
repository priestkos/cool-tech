import { describe, expect, test } from "bun:test"
import { detectSplatFileType, isSplatFileName } from "./file-types"

describe("detectSplatFileType", () => {
  test("accepts known extensions", () => {
    expect(detectSplatFileType("scene.ply")).toBe("ply")
    expect(detectSplatFileType("x.SPZ")).toBe("spz")
    expect(detectSplatFileType("/path/lod-meta.json/../scene.sog")).toBe("sog")
    expect(detectSplatFileType("chunk.rad")).toBe("rad")
  })

  test("rejects unknown extensions", () => {
    expect(detectSplatFileType("image.png")).toBeNull()
    expect(isSplatFileName("readme.md")).toBe(false)
  })
})