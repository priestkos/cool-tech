export type GpuProbe =
  | { ok: true; webgpu: boolean; webgl2: boolean }
  | { ok: false; message: string }

export function probeGpuCapability(): GpuProbe {
  if (typeof window === 'undefined') {
    return { ok: true, webgpu: true, webgl2: true }
  }
  const webgpu = typeof navigator !== 'undefined' && 'gpu' in navigator
  const canvas = document.createElement('canvas')
  const webgl2 = Boolean(canvas.getContext('webgl2'))
  if (!webgpu && !webgl2) {
    return {
      ok: false,
      message:
        'This lab needs WebGPU or WebGL 2. Neither backend is available in this browser.',
    }
  }
  return { ok: true, webgpu, webgl2 }
}