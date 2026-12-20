import { describe, expect, test } from "bun:test"
import { resolveNode26Bin } from "../server/node-path.ts"
import { runVerify } from "../server/verify-runner.ts"

const MAX_SOURCE_BYTES = 96 * 1024

describe("runVerify gates", () => {
  test("rejects a source one byte over the 96 KB limit", async () => {
    const result = await runVerify("a".repeat(MAX_SOURCE_BYTES + 1), "over.ts")
    expect(result).toEqual({ ok: false, error: "Source exceeds 96 KB limit" })
  })

  test("counts UTF-8 bytes rather than string length", async () => {
    const source = "é".repeat(MAX_SOURCE_BYTES / 2 + 1)
    expect(source.length).toBeLessThan(MAX_SOURCE_BYTES)
    expect(new TextEncoder().encode(source).byteLength).toBeGreaterThan(MAX_SOURCE_BYTES)
    const result = await runVerify(source, "utf8.ts")
    expect(result).toEqual({ ok: false, error: "Source exceeds 96 KB limit" })
  })

  test("does not treat an exactly 96 KB source as oversized", async () => {
    const result = await runVerify("a".repeat(MAX_SOURCE_BYTES), "exact.ts")
    if (!result.ok) {
      expect(result.error).not.toBe("Source exceeds 96 KB limit")
    }
  })

  test.skipIf(resolveNode26Bin() !== undefined)(
    "reports a missing Node 26 binary after the size gate",
    async () => {
      const result = await runVerify("export const n = 1;\n", "missing-node.ts")
      expect(result).toEqual({
        ok: false,
        error: "Node 26 not found. Set TLA_TS_NODE_BIN to a Node 26 binary.",
      })
    },
  )
})
