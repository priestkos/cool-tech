import { describe, expect, test } from "bun:test"
import { agentToolSchemas, listAgentToolNames } from "../src/lib/mcp-tools.ts"

describe("MCP agent tools", () => {
  test("lists snapshot and act", () => {
    expect(listAgentToolNames()).toEqual(["snapshot", "act"])
  })

  test("act requires steps", () => {
    const act = agentToolSchemas().find((t) => t.name === "act")
    expect(act?.required).toContain("steps")
  })
})