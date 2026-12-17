export type GpuCapability =
  | { ok: true; webgpu: boolean; webgl2: boolean }
  | { ok: false; message: string }

export function probeGpuCapability(): GpuCapability {
  if (typeof document === 'undefined') {
    return { ok: false, message: 'GPU check requires a browser.' }
  }
  const canvas = document.createElement('canvas')
  const webgl2 = !!canvas.getContext('webgl2')
  const webgpu = 'gpu' in navigator
  if (!webgpu && !webgl2) {
    return {
      ok: false,
      message:
        'This lab needs WebGPU or WebGL 2. Try a current Chromium or Firefox build with hardware or software GPU enabled.',
    }
  }
  return { ok: true, webgpu, webgl2 }
}