import type { LoadProgressEvent } from '@huggingface/diffusers'

export interface ComponentDownloadState {
  component: string
  loaded: number
  total: number | null
  phase: LoadProgressEvent['phase']
  fromCache?: boolean
}

export interface LoadProgressState {
  byComponent: Record<string, ComponentDownloadState>
  lastEvent: LoadProgressEvent | null
}

export function createLoadProgressState(): LoadProgressState {
  return { byComponent: {}, lastEvent: null }
}

export function reduceLoadProgress(state: LoadProgressState, event: LoadProgressEvent): LoadProgressState {
  const component = event.component ?? 'weights'
  const prev = state.byComponent[component]
  const loaded = event.loaded ?? prev?.loaded ?? 0
  const total = event.total === undefined ? (prev?.total ?? null) : event.total
  const next: ComponentDownloadState = {
    component,
    loaded,
    total,
    phase: event.phase,
    fromCache: event.fromCache ?? prev?.fromCache,
  }
  return {
    lastEvent: event,
    byComponent: { ...state.byComponent, [component]: next },
  }
}

export function downloadPercent(entry: ComponentDownloadState): number | null {
  if (entry.total === null || entry.total <= 0) return null
  return Math.min(100, Math.round((100 * entry.loaded) / entry.total))
}