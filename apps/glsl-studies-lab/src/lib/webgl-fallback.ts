export const WEBGL2_UNAVAILABLE_MESSAGE =
  "WebGL2 is not available in this browser. The glsl-studies Lab needs a WebGL2 graphics context to render procedural shaders."

export function supportsWebGL2(): boolean {
  if (typeof document === "undefined") return false
  const canvas = document.createElement("canvas")
  const gl = canvas.getContext("webgl2")
  return gl != null
}