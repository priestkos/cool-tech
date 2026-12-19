import { afterEach, describe, expect, test } from "bun:test"
import { resolveNode26Bin } from "../server/node-path.ts"

const original = process.env.TLA_TS_NODE_BIN

afterEach(() => {
  if (original === undefined) delete process.env.TLA_TS_NODE_BIN
  else process.env.TLA_TS_NODE_BIN = original
})

describe("resolveNode26Bin", () => {
  test("uses TLA_TS_NODE_BIN when that path exists", () => {
    process.env.TLA_TS_NODE_BIN = process.execPath
    expect(resolveNode26Bin()).toBe(process.execPath)
  })

  test("ignores a missing TLA_TS_NODE_BIN path", () => {
    process.env.TLA_TS_NODE_BIN = "/no/such/tla-ts-node-bin"
    expect(resolveNode26Bin()).not.toBe("/no/such/tla-ts-node-bin")
  })
})
