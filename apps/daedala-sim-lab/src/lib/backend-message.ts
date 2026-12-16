import type { GpuBackend } from './scene-catalog'

export const FALLBACK_USER_MESSAGE =
  'This lab needs WebGPU or WebGL2 (three.js WebGPU backend). Use a current Chromium-based browser with GPU support enabled.'

export function detectBackendFromFlags(hasWebGpu: boolean, hasWebGl2: boolean): GpuBackend {
  if (hasWebGpu) return 'webgpu'
  if (hasWebGl2) return 'webgl2'
  return 'none'
}

export function backendLabel(backend: GpuBackend): string {
  switch (backend) {
    case 'webgpu':
      return 'WebGPU'
    case 'webgl2':
      return 'WebGL2'
    case 'none':
      return 'Unavailable'
    default: {
      const _x: never = backend
      return _x
    }
  }
}