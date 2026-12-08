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

  test("the first keyword rule wins", () => {
    const sequence = matchMockDescribe("sequence architecture")
    expect(sequence?.type).toBe("sequence")
    expect(sequence?.fixtureFile).toBe("example-sequence.html")

    const cache = matchMockDescribe("cache")
    expect(cache?.type).toBe("architecture")
    expect(cache?.fixtureFile).toBe("example-architecture.html")
  })

  test("bare token is not the sequence rule, and slug fallback is exact", () => {
    expect(matchMockDescribe("token")).toBeNull()
    expect(matchMockDescribe("token refresh")?.type).toBe("sequence")

    const heatmap = matchMockDescribe("heatmap")
    expect(heatmap?.type).toBe("heatmap")
    expect(heatmap?.fixtureFile).toBe("example-heatmap.html")
    expect(matchMockDescribe("Heat Map")).toBeNull()
    expect(matchMockDescribe("not-a-type")).toBeNull()
  })
})