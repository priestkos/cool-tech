import type { SimBackend } from '../scenes/scene-types.ts'

export interface CapabilitySnapshot {
  webgpu: boolean
  shaderF16: boolean
}

export interface RuntimePath {
  backend: SimBackend
  precision: 'fp32' | 'f16' | 'auto'
  f16Allowed: boolean
  note?: string
}

/** Choose backend/precision for scene boot from probe + user choices. */
export function resolveRuntimePath(
  caps: CapabilitySnapshot,
  wantedPrecision: 'fp32' | 'f16' | 'auto',
  preferCpuFallback: boolean,
): RuntimePath {
  if (caps.webgpu) {
    const f16Allowed = caps.shaderF16
    let precision = wantedPrecision
    let note: string | undefined
    if (wantedPrecision === 'f16' && !f16Allowed) {
      precision = 'fp32'
      note = 'shader-f16 unavailable; running FP32'
    }
    return { backend: 'webgpu', precision, f16Allowed, note }
  }
  if (preferCpuFallback) {
    return {
      backend: 'cpu-ref',
      precision: wantedPrecision === 'f16' ? 'fp32' : wantedPrecision,
      f16Allowed: false,
      note: 'WebGPU unavailable; attempting CPU reference backend (may be too slow for full scenes)',
    }
  }
  return {
    backend: 'webgpu',
    precision: wantedPrecision,
    f16Allowed: false,
    note: 'WebGPU required',
  }
}