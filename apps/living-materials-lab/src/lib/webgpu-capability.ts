export type GpuCapability =
  | { ready: true; label: string }
  | { ready: false; label: string; reason: string }

export function probeWebGpu(): GpuCapability {
  if (typeof navigator === "undefined") {
    return { ready: false, label: "No WebGPU", reason: "SSR" }
  }
  if (!navigator.gpu) {
    return {
      ready: false,
      label: "WebGPU unavailable",
      reason: "This browser does not expose navigator.gpu.",
    }
  }
  return { ready: true, label: "WebGPU available" }
}