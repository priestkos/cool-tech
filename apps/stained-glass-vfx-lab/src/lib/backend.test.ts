import { describe, expect, test } from "bun:test"
import { detectBackendFromRenderer } from "./backend"

describe("backend detection", () => {
  test("honors ?webgl force flag", () => {
    expect(detectBackendFromRenderer({}, true).label).toBe("WebGL2")
    expect(detectBackendFromRenderer({}, true).forced).toBe(true)
  })

  test("reads isWebGPUBackend when present", () => {
    expect(
      detectBackendFromRenderer({ backend: { isWebGPUBackend: true } }, false).backend,
    ).toBe("webgpu")
    expect(
      detectBackendFromRenderer({ backend: { isWebGPUBackend: false } }, false).backend,
    ).toBe("webgl2")
  })
})