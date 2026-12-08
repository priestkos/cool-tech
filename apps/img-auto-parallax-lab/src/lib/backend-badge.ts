import type { ParallaxActiveRenderer } from "img-auto-parallax"

export type BackendBadge = {
  label: string
  variant: "webgpu" | "webgl" | "static" | "pending" | "unsupported"
  detail: string
}

export function resolveBackendBadge(input: {
  hasWebGpu: boolean
  renderer: ParallaxActiveRenderer | null
  state?: string | null
}): BackendBadge {
  if (input.renderer === "webgpu") {
    return {
      label: "WebGPU",
      variant: "webgpu",
      detail: "Live depth estimation and full parallax pipeline.",
    }
  }
  if (input.renderer === "webgl") {
    return {
      label: "WebGL",
      variant: "webgl",
      detail: "Precompiled depth map (`src-depth`) rendering path.",
    }
  }
  if (input.renderer === "static") {
    return {
      label: "Static",
      variant: "static",
      detail: "Plain image fallback (no GPU parallax).",
    }
  }
  if (input.hasWebGpu) {
    return {
      label: "Initializing",
      variant: "pending",
      detail: "WebGPU available; waiting for depth map or first frame.",
    }
  }
  return {
    label: "No WebGPU",
    variant: "unsupported",
    detail: input.state === "unsupported"
      ? "Use the precompiled depth sample or a browser with WebGPU."
      : "WebGPU adapter not exposed on this device.",
  }
}