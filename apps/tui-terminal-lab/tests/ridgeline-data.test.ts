import { describe, expect, test } from "bun:test"
import {
  activeEndpointIndex,
  binHistogram,
  endpointHistogram,
  MOCK_ENDPOINTS,
} from "../src/lib/ridgeline-data.ts"

describe("ridgeline data", () => {
  test("histogram is non-negative", () => {
    const endpoint = MOCK_ENDPOINTS[0]!
    for (let id = 0; id < 5; id++) {
      for (let u = 0; u <= 1; u += 0.1) {
        expect(endpointHistogram(id, u, endpoint)).toBeGreaterThanOrEqual(0)
      }
    }
  })

  test("binHistogram counts samples", () => {
    const bins = binHistogram([0.1, 0.15, 0.9], 4)
    expect(bins.reduce((a, b) => a + b, 0)).toBe(3)
    expect(bins[0]).toBe(2)
    expect(bins[3]).toBe(1)
  })

  test("activeEndpointIndex cycles endpoints", () => {
    expect(activeEndpointIndex(0)).toBe(0)
    expect(activeEndpointIndex(6)).toBe(1)
    expect(activeEndpointIndex(24)).toBe(0)
  })
})