import type { BackendPreference } from "./stats"

/** Software rasterizers that break Radix WebGPU (device lost on SwiftShader). */
const SOFTWARE_WEBGL_RENDERER_RE =
  /swiftshader|llvmpipe|lavapipe|microsoft basic render driver|software rasterizer/i

export function readWebGlDebugRendererString(): string | null {
  if (typeof document === "undefined") return null
  const canvas = document.createElement("canvas")
  const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl")
  if (!gl) return null
  const ext = gl.getExtension("WEBGL_debug_renderer_info")
  if (!ext) return null
  const vendor = gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) as string
  const renderer = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) as string
  return `${vendor} ${renderer}`.trim()
}

export function isSoftwareSwiftShaderWebGl(rendererString: string | null): boolean {
  if (!rendererString) return false
  return SOFTWARE_WEBGL_RENDERER_RE.test(rendererString)
}

/**
 * Prefer WebGPU on real GPUs; force Radix WebGL2 fallback when ANGLE/SwiftShader is detected.
 */
export function resolveRadixBackendPreference(
  preference: BackendPreference,
  rendererString = readWebGlDebugRendererString(),
): BackendPreference {
  if (preference === "webgpu-gl") return preference
  if (!isSoftwareSwiftShaderWebGl(rendererString)) return preference
  return "webgpu-gl"
}