import type { RendererPreference } from './lab-types'

export type ViewerBackend = 'webgpu' | 'webgl2' | 'software'

export function readPageBackendOverride(): RendererPreference | null {
  if (typeof window === 'undefined') return null
  const raw = new URLSearchParams(window.location.search).get('backend')
  if (raw === 'webgpu' || raw === 'webgl2' || raw === 'software') return raw
  return null
}

export function webGpuAvailable(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator && navigator.gpu != null
}

export function backendLabel(pref: RendererPreference): string {
  switch (pref) {
    case 'webgpu':
      return 'WebGPU'
    case 'webgl2':
      return 'WebGL 2'
    case 'software':
      return 'Software (CPU)'
    default: {
      const _exhaustive: never = pref
      return _exhaustive
    }
  }
}

export function displacementModeLabel(
  activeBackend: ViewerBackend | null,
  displacementOn: boolean,
  cpuBakeActive: boolean,
): string {
  if (!displacementOn) return 'Displacement off'
  if (activeBackend === 'webgpu') return 'Displacement: GPU-native (WebGPU vertex stage)'
  if (cpuBakeActive) return 'Displacement: CPU-baked (evalVertexCpu → updateMeshVertices)'
  return 'Displacement: surface-only on this backend'
}

/** When strict mount fails, suggest the next backend to try manually. */
export function suggestFallbackAfterFailure(pref: RendererPreference): RendererPreference | null {
  switch (pref) {
    case 'webgpu':
      return 'webgl2'
    case 'webgl2':
      return 'software'
    case 'software':
      return null
    default: {
      const _exhaustive: never = pref
      return _exhaustive
    }
  }
}

export function fixedBackendFailureMessage(pref: RendererPreference): string {
  return `${backendLabel(pref)} could not start with strictBackend. Use the renderer switcher to try ${
    suggestFallbackAfterFailure(pref) ? backendLabel(suggestFallbackAfterFailure(pref)!) : 'another preset'
  }, or check browser support.`
}