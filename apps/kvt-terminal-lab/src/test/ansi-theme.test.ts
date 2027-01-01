import { describe, expect, test } from "bun:test"
import { xterm256Color } from "../lib/ansi-theme"

describe("xterm256Color", () => {
  test("maps 256-color accents", () => {
    expect(xterm256Color(207)).toBe("#ff5fff")
    expect(xterm256Color(51)).toBe("#00ffff")
  })
})