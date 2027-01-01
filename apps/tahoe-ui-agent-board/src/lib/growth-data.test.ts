import { describe, expect, test } from "bun:test"
import { promoteCostChart } from "./mock-agent"
import { seriesFor } from "./growth-data"

describe("growth-data", () => {
  test("series are deterministic", () => {
    const a = seriesFor("cost-per-customer", 12, "enterprise")
    const b = seriesFor("cost-per-customer", 12, "enterprise")
    expect(a).toEqual(b)
    expect(a.length).toBe(12)
  })

  test("promoteCostChart moves CAC first", () => {
    expect(promoteCostChart(["weekly-signups", "cost-per-customer", "activation"])[0]).toBe("cost-per-customer")
  })
})