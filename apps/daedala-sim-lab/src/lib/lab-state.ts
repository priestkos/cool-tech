import type { GpuBackend } from './scene-catalog'

export type PlaybackState = 'idle' | 'playing' | 'paused'

export type LabState = {
  sceneId: string
  playback: PlaybackState
  params: Record<string, number>
  fps: number
  backend: GpuBackend
  viewerReady: boolean
  checksSummary: string | null
}

export function initialLabState(sceneId: string, paramDefaults: Record<string, number>): LabState {
  return {
    sceneId,
    playback: 'playing',
    params: { ...paramDefaults },
    fps: 0,
    backend: 'none',
    viewerReady: false,
    checksSummary: null,
  }
}

export type LabAction =
  | { type: 'set_scene'; sceneId: string; paramDefaults: Record<string, number> }
  | { type: 'set_param'; id: string; value: number }
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'restart' }
  | { type: 'viewer_stats'; fps: number; backend: GpuBackend; ready: boolean; checks?: string | null }

export function clampParam(min: number, max: number, value: number): number {
  return Math.min(max, Math.max(min, value))
}

export function labReducer(state: LabState, action: LabAction): LabState {
  switch (action.type) {
    case 'set_scene':
      return {
        ...state,
        sceneId: action.sceneId,
        params: { ...action.paramDefaults },
        playback: 'playing',
        viewerReady: false,
        fps: 0,
        backend: 'none',
        checksSummary: null,
      }
    case 'set_param':
      return { ...state, params: { ...state.params, [action.id]: action.value } }
    case 'play':
      return { ...state, playback: 'playing' }
    case 'pause':
      return state.playback === 'playing' ? { ...state, playback: 'paused' } : state
    case 'restart':
      return { ...state, playback: 'playing' }
    case 'viewer_stats':
      return {
        ...state,
        fps: action.fps,
        backend: action.backend,
        viewerReady: action.ready,
        checksSummary: action.checks ?? state.checksSummary,
      }
    default: {
      const _x: never = action
      return _x
    }
  }
}