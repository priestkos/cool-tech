import { describe, expect, test } from "bun:test"
import {
  isSoftwareSwiftShaderWebGl,
  resolveRadixBackendPreference,
} from "./swiftshader-detect"

describe("SwiftShader detection", () => {
  test("flags ANGLE SwiftShader renderer strings", () => {
    expect(
      isSoftwareSwiftShaderWebGl(
        "Google Inc. ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)",
      ),
    ).toBe(true)
  })

  test("does not flag discrete GPU strings", () => {
    expect(
      isSoftwareSwiftShaderWebGl("Google Inc. (NVIDIA) ANGLE (NVIDIA, NVIDIA GeForce GTX 1080)"),
    ).toBe(false)
  })

  test("forces webgpu-gl for auto/webgpu on SwiftShader", () => {
    const swift =
      "Google Inc. ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)"
    expect(resolveRadixBackendPreference("auto", swift)).toBe("webgpu-gl")
    expect(resolveRadixBackendPreference("webgpu", swift)).toBe("webgpu-gl")
    expect(resolveRadixBackendPreference("webgpu-gl", swift)).toBe("webgpu-gl")
  })

  test("keeps auto on hardware GL", () => {
    const hw = "Google Inc. (NVIDIA) ANGLE (NVIDIA, NVIDIA GeForce GTX 1080)"
    expect(resolveRadixBackendPreference("auto", hw)).toBe("auto")
    expect(resolveRadixBackendPreference("webgpu", hw)).toBe("webgpu")
  })
})