export type GfxBackend = "webgpu" | "webgl2" | "unknown"

export type BackendBadge = {
  label: string
  backend: GfxBackend
  forced: boolean
}

export function detectBackendFromRenderer(renderer: unknown, forceWebgl: boolean): BackendBadge {
  if (forceWebgl) {
    return { label: "WebGL2", backend: "webgl2", forced: true }
  }
  const backend = (renderer as { backend?: { isWebGPUBackend?: boolean } } | undefined)?.backend
  if (backend?.isWebGPUBackend === true) {
    return { label: "WebGPU", backend: "webgpu", forced: false }
  }
  if (backend?.isWebGPUBackend === false) {
    return { label: "WebGL2", backend: "webgl2", forced: false }
  }
  return { label: "WebGL2", backend: "webgl2", forced: false }
}

export function hostSupportsWebGpu(): boolean {
  return typeof navigator !== "undefined" && Boolean(navigator.gpu)
}