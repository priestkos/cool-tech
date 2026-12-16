import type { AspectRatio, ExplainerStyleMeta } from './catalog'
import { catalog } from './catalog'
import type { ExportState, PlaybackMode } from './playback'

export type LabState = {
  selectedStyleId: string
  stationFilter: string | 'all'
  searchQuery: string
  aspect: AspectRatio
  playback: PlaybackMode
  currentTime: number
  duration: number
  stageReady: boolean
  exportState: ExportState
}

export const DEFAULT_STYLE_ID = 'vox-halftone'

export function initialLabState(): LabState {
  const id = catalog.styles.some((s) => s.id === DEFAULT_STYLE_ID)
    ? DEFAULT_STYLE_ID
    : (catalog.styles[0]?.id ?? '')
  return {
    selectedStyleId: id,
    stationFilter: 'all',
    searchQuery: '',
    aspect: '16:9',
    playback: 'paused',
    currentTime: 0,
    duration: styleByIdOrFirst(id)?.duration ?? 15,
    stageReady: false,
    exportState: { status: 'idle' },
  }
}

function styleByIdOrFirst(id: string): ExplainerStyleMeta | undefined {
  return catalog.styles.find((s) => s.id === id) ?? catalog.styles[0]
}

export type LabAction =
  | { type: 'set_search'; query: string }
  | { type: 'set_station'; station: string | 'all' }
  | { type: 'select_style'; styleId: string }
  | { type: 'set_aspect'; aspect: AspectRatio }
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'restart' }
  | { type: 'seek'; time: number }
  | { type: 'tick'; time: number; duration: number }
  | { type: 'stage_loading' }
  | { type: 'stage_ready'; duration: number }
  | { type: 'set_export'; exportState: ExportState }

export function labReducer(state: LabState, action: LabAction): LabState {
  switch (action.type) {
    case 'set_search':
      return { ...state, searchQuery: action.query }
    case 'set_station':
      return { ...state, stationFilter: action.station }
    case 'select_style': {
      const meta = catalog.styles.find((s) => s.id === action.styleId)
      if (!meta) return state
      return {
        ...state,
        selectedStyleId: meta.id,
        playback: 'paused',
        currentTime: 0,
        duration: meta.duration,
        stageReady: false,
        exportState: { status: 'idle' },
      }
    }
    case 'set_aspect':
      return { ...state, aspect: action.aspect, stageReady: false, playback: 'paused', currentTime: 0 }
    case 'play':
      return state.stageReady ? { ...state, playback: 'playing' } : state
    case 'pause':
      return { ...state, playback: 'paused' }
    case 'restart':
      return { ...state, playback: 'paused', currentTime: 0 }
    case 'seek':
      return { ...state, currentTime: action.time, playback: 'paused' }
    case 'tick':
      return {
        ...state,
        currentTime: action.time,
        duration: action.duration > 0 ? action.duration : state.duration,
      }
    case 'stage_loading':
      return { ...state, stageReady: false }
    case 'stage_ready':
      return {
        ...state,
        stageReady: true,
        duration: action.duration,
        currentTime: 0,
        playback: 'paused',
      }
    case 'set_export':
      return { ...state, exportState: action.exportState }
    default: {
      const _never: never = action
      return _never
    }
  }
}