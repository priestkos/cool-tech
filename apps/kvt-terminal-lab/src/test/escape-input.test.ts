import { describe, expect, test } from "bun:test"
import { listEscapeSequences, unescapeTerminalInput } from "../lib/escape-input"

describe("unescapeTerminalInput", () => {
  test("decodes hex and named escapes", () => {
    const raw = unescapeTerminalInput(String.raw`\x1b[31mred\e[0m\n`)
    expect(raw.charCodeAt(0)).toBe(0x1b)
    expect(raw.includes("red")).toBe(true)
    expect(raw.endsWith("\n")).toBe(true)
  })
})

describe("listEscapeSequences", () => {
  test("labels CSI color sequences", () => {
    const raw = unescapeTerminalInput(String.raw`\x1b[31mA\e[0m`)
    const items = listEscapeSequences(raw)
    expect(items.some((i) => i.kind === "csi" && i.label.includes("SGR"))).toBe(true)
  })
})