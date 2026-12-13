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
      return { status: 'unavailable', reason: 'No WebGPU adapter (enable GPU or software WebGPU)' }
    }
    const info = adapter.info
    const adapterName = info?.description || info?.device || undefined
    return { status: 'available', adapterName }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { status: 'unavailable', reason: msg }
  }
}

export function formatCameraReadout(view: {
  center: readonly [number, number]
  zoom: number
  bearing: number
  pitch: number
}): string {
  const [lon, lat] = view.center
  const bearingDeg = (view.bearing * 180) / Math.PI
  const pitchDeg = (view.pitch * 180) / Math.PI
  return `${lat.toFixed(4)}°, ${lon.toFixed(4)}° · z ${view.zoom.toFixed(2)} · bearing ${bearingDeg.toFixed(1)}° · pitch ${pitchDeg.toFixed(1)}°`
}