export interface GpuAdapterLimitsSummary {
  maxTextureDimension2D?: number
  maxBufferSize?: number
  maxStorageBufferBindingSize?: number
}

export interface WebGpuDiagnosticState {
  hasNavigatorGpu: boolean
  adapterDescription: string | null
  adapterVendor: string | null
  adapterArchitecture: string | null
  adapterDevice: string | null
  features: string[]
  limits: GpuAdapterLimitsSummary
  fallbackMessage: string | null
  errorMessage: string | null
}

function formatLimits(adapter: GPUAdapter): GpuAdapterLimitsSummary {
  const limits = adapter.limits
  return {
    maxTextureDimension2D: limits.maxTextureDimension2D,
    maxBufferSize: limits.maxBufferSize,
    maxStorageBufferBindingSize: limits.maxStorageBufferBindingSize,
  }
}

export async function probeWebGpu(): Promise<WebGpuDiagnosticState> {
  const base: WebGpuDiagnosticState = {
    hasNavigatorGpu: typeof navigator !== 'undefined' && 'gpu' in navigator,
    adapterDescription: null,
    adapterVendor: null,
    adapterArchitecture: null,
    adapterDevice: null,
    features: [],
    limits: {},
    fallbackMessage: null,
    errorMessage: null,
  }

  if (!base.hasNavigatorGpu) {
    base.fallbackMessage =
      'WebGPU is not available in this browser. Use Chrome or Edge over HTTPS or localhost, and enable unsafe WebGPU if needed (chrome://flags/#enable-unsafe-webgpu).'
    return base
  }

  try {
    const gpu = navigator.gpu
    const adapter = await gpu.requestAdapter()
    if (!adapter) {
      base.fallbackMessage = 'No WebGPU adapter was returned. Update GPU drivers or try another browser.'
      return base
    }
    const info = adapter.info
    base.adapterDescription = info.description ?? null
    base.adapterVendor = info.vendor ?? null
    base.adapterArchitecture = info.architecture ?? null
    base.adapterDevice = info.device ?? null
    base.features = [...adapter.features].sort()
    base.limits = formatLimits(adapter)
    if (!base.features.includes('shader-f16')) {
      base.fallbackMessage =
        'shader-f16 is not enabled on this adapter. Some checkpoints may still run in float32; Wan float16 paths may be slower or unavailable.'
    }
    return base
  } catch (err) {
    base.errorMessage = err instanceof Error ? err.message : 'WebGPU probe failed'
    return base
  }
}

export interface ModelAvailabilityState {
  modelId: string
  ok: boolean
  reason: string | null
  checkedAt: string
}

export function formatAvailabilityForDisplay(state: ModelAvailabilityState | null): string {
  if (!state) return 'Not checked yet'
  if (state.ok) return `Available for ${state.modelId}`
  return state.reason ?? 'Not available on this device'
}

export function formatWebGpuSummary(state: WebGpuDiagnosticState): string {
  if (!state.hasNavigatorGpu) return 'WebGPU: missing'
  if (state.errorMessage) return `WebGPU error: ${state.errorMessage}`
  if (!state.adapterDescription && !state.adapterDevice) return 'WebGPU: no adapter'
  const name =
    state.adapterDescription || state.adapterDevice || state.adapterVendor || 'adapter'
  const f16 = state.features.includes('shader-f16') ? 'shader-f16' : 'no shader-f16'
  return `${name} · ${f16}`
}