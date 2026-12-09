import { describe, expect, test } from "bun:test"
import { resolveBackendBadge } from "./backend-badge"

describe("resolveBackendBadge", () => {
  test("prefers active renderer", () => {
    expect(resolveBackendBadge({ hasWebGpu: true, renderer: "webgl" }).variant).toBe("webgl")
  })

  test("pending when WebGPU exists but renderer unknown", () => {
    expect(resolveBackendBadge({ hasWebGpu: true, renderer: null }).variant).toBe("pending")
  })

  test("unsupported without WebGPU", () => {
    expect(resolveBackendBadge({ hasWebGpu: false, renderer: null }).variant).toBe("unsupported")
  })
})