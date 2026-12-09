import { describe, expect, test } from "bun:test"
import {
  buildConverterFlags,
  DEFAULT_CONVERTER_STATE,
  reduceConverterProgress,
  INITIAL_CONVERTER_UI,
} from "./converter-state"

describe("converter state", () => {
  test("buildConverterFlags maps RAD options", () => {
    const flags = buildConverterFlags({
      ...DEFAULT_CONVERTER_STATE,
      radChunked: true,
      lodBase: 1.5,
    })
    expect(flags["lod-base"]).toBe(1.5)
    expect(flags["rad-chunked"]).toBe(true)
  })

  test("reduceConverterProgress tracks percent", () => {
    const next = reduceConverterProgress(INITIAL_CONVERTER_UI, {
      progress: { percent: 42, line: "Encoding" },
    })
    expect(next.phase).toBe("running")
    expect(next.progressPercent).toBe(42)
  })
})