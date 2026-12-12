export type WebGpuCapabilityState =
  | { status: 'checking' }
  | { status: 'available'; adapterName?: string }
  | { status: 'unavailable'; reason: string }

export async function probeWebGpu(): Promise<WebGpuCapabilityState> {
  if (typeof navigator === 'undefined' || !navigator.gpu) {
    return { status: 'unavailable', reason: 'navigator.gpu is missing (WebGPU required)' }
  }
  try {
    const adapter = await navigator.gpu.requestAdapter()
    if (!adapter) {
      return { status: 'unavailable', reason: 'No WebGPU adapter (software GPU may be blocked)' }
    }
    const info = adapter.info
    const adapterName = info?.description || info?.device || undefined
    return { status: 'available', adapterName }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { status: 'unavailable', reason: msg }
  }
}