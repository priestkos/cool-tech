/** Prefer WebGL2 on ANGLE/SwiftShader — WebGPU init succeeds but the kit frame does not. */
export function isSoftwareGlRenderer(): boolean {
  if (typeof document === "undefined") return false
  try {
    const canvas = document.createElement("canvas")
    const gl = canvas.getContext("webgl")
    const ext = gl?.getExtension("WEBGL_debug_renderer_info")
    if (!ext || !gl) return false
    const label = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)).toLowerCase()
    return (
      label.includes("swiftshader") ||
      label.includes("llvmpipe") ||
      label.includes("softpipe") ||
      label.includes("lavapipe")
    )
  } catch {
    return false
  }
}