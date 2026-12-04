export type BackendBadge =
  | { state: "checking" }
  | { state: "webgpu" | "webgl2"; label: string }
  | { state: "unsupported"; label: string; detail: string }

export type HostCaps = { webgpu: boolean; webgl2: boolean }

export function badgeForHost(
  backend: "webgl2" | undefined,
  hostCaps: HostCaps,
): BackendBadge {
  if (backend === "webgl2") {
    if (!hostCaps.webgl2) {
      return {
        state: "unsupported",
        label: "WebGL2 unavailable",
        detail: "This browser cannot create a WebGL2 context. The iframe may fail to render.",
      }
    }
    return { state: "checking" }
  }
  if (!hostCaps.webgpu && !hostCaps.webgl2) {
    return {
      state: "unsupported",
      label: "No GPU backend",
      detail: "Neither WebGPU nor WebGL2 is available in this browser.",
    }
  }
  return { state: "checking" }
}

export function badgeFromOceanFrame(frameDoc: Document | null | undefined): BackendBadge | null {
  const canvas = frameDoc?.querySelector("canvas")
  const reported = canvas?.dataset.backend
  if (reported === "webgpu") {
    return { state: "webgpu", label: "WebGPU" }
  }
  if (reported === "webgl2") {
    return { state: "webgl2", label: "WebGL2" }
  }
  const status = frameDoc?.querySelector("#status") as HTMLElement | null
  const statusText = status?.textContent?.trim() ?? ""
  if (status && !status.hidden && statusText && !/^Preparing wave field/i.test(statusText)) {
    return {
      state: "unsupported",
      label: "Renderer error",
      detail: statusText,
    }
  }
  return null
}
