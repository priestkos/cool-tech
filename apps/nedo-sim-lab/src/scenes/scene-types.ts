export type PrecisionChoice = 'fp32' | 'f16' | 'auto'

export type SimBackend = 'webgpu' | 'cpu-ref'

export interface FrameTelemetry {
  fps: number
  msPerFrame: number
}

export interface ColliderEntry {
  label: string
  enabled: boolean
  setEnabled: (on: boolean) => void
}

export interface SceneRunOptions {
  hudRoot: HTMLElement
  canvasHost: HTMLElement
  precision: PrecisionChoice
  backend: SimBackend
  onFrame?: (telemetry: FrameTelemetry) => void
  onCollidersReady?: (colliders: ColliderEntry[]) => void
  onWorldInfo?: (info: { precision: string; backend: SimBackend }) => void
}

export interface SceneHandle {
  ok: boolean
  error?: string
  dispose: () => void
  getColliders: () => ColliderEntry[]
}

export function emptySceneHandle(error?: string): SceneHandle {
  return {
    ok: false,
    error,
    dispose: () => {},
    getColliders: () => [],
  }
}

export function formatStatsLine(fps: number, msPerFrame: number): string {
  return `${fps.toFixed(0)} fps · ${msPerFrame.toFixed(1)} ms`
}