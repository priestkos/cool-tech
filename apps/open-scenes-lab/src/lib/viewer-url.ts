import type { LabSceneId } from './scene-registry.ts'
import type { WeatherState } from './weather-state.ts'

export type ViewerUrlOptions = {
  sceneId: LabSceneId
  weather: WeatherState
  flythrough?: string
  mobileCam?: boolean
}

/** Path to upstream stream under the Vite `/viewer` proxy (same-origin for WebGPU + director API). */
export function buildViewerPath(opts: ViewerUrlOptions): string {
  const q = new URLSearchParams()
  q.set('scene', opts.sceneId)
  q.set('embed', '1')
  q.set('server', '1')
  q.set('debug', '1')
  q.set('snow', String(opts.weather.snow))
  q.set('rain', String(opts.weather.rain))
  q.set('fog', String(opts.weather.fog))
  q.set('ip', opts.mobileCam ? '1' : '0')
  if (opts.flythrough) {
    for (const part of opts.flythrough.split('&')) {
      const [k, v] = part.split('=')
      if (k) q.set(k, v ?? '1')
    }
  }
  return `/viewer/stream_view.html?${q.toString()}`
}

export function directorPatchUrl(sceneId: LabSceneId): string {
  return `/api/debug/${encodeURIComponent(sceneId)}/patch`
}