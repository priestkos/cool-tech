export type RenderBackend = 'webgpu' | 'webgl2' | 'unknown' | 'unsupported'

export function parseRendererDataset(value: string | undefined): RenderBackend {
  if (value === 'webgpu' || value === 'webgl2') return value
  if (value === 'unsupported') return 'unsupported'
  return 'unknown'
}

export function backendLabel(backend: RenderBackend): string {
  switch (backend) {
    case 'webgpu':
      return 'WebGPU'
    case 'webgl2':
      return 'WebGL2'
    case 'unsupported':
      return 'Unsupported'
    default:
      return 'Detecting…'
  }
}

/** Exhaustive helper for telemetry union expansion in UI. */
export function isActiveBackend(backend: RenderBackend): boolean {
  return backend === 'webgpu' || backend === 'webgl2'
}