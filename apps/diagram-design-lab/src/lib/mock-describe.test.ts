import { describe, expect, test } from "bun:test"
import { matchMockDescribe } from "./mock-describe"

describe("matchMockDescribe", () => {
  test("maps architecture sentence", () => {
    const m = matchMockDescribe("architecture: frontend, API, DB, Redis")
    expect(m?.type).toBe("architecture")
    expect(m?.fixtureFile).toBe("example-architecture.html")
  })

  test("maps sequence oauth keywords", () => {
    const m = matchMockDescribe("sequence of bearer call with 401 token refresh")
    expect(m?.type).toBe("sequence")
  })

  test("returns null for empty", () => {
    expect(matchMockDescribe("   ")).toBeNull()
  })
})