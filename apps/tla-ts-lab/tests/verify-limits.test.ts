import { describe, expect, test } from "bun:test"
import { runVerify } from "../server/verify-runner.ts"

describe("runVerify limits", () => {
  test("rejects source larger than 96 KB before spawning a worker", async () => {
    const result = await runVerify("x".repeat(96 * 1024 + 1), "too-big.ts")
    expect(result).toEqual({ ok: false, error: "Source exceeds 96 KB limit" })
  })

  test("counts UTF-8 bytes rather than UTF-16 code units", async () => {
    const source = "é".repeat(48 * 1024 + 1)
    expect(source.length).toBeLessThan(96 * 1024)
    const result = await runVerify(source, "utf8.ts")
    expect(result).toEqual({ ok: false, error: "Source exceeds 96 KB limit" })
  })
})
