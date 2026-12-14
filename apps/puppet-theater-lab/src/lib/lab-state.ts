import type {
  ExpressionId,
  GestureId,
  LabMode,
  LoopId,
  PlaceId,
  PuppetId,
  TheatreId,
} from './lab-config'

export type ScenePlayback = 'idle' | 'playing' | 'paused'

export type LabState = {
  mode: LabMode
  theatre: TheatreId
  place: PlaceId
  night: boolean
  puppet: PuppetId
  expression: ExpressionId
  lastGesture: GestureId | null
  activeLoop: LoopId | null
  scenePlayback: ScenePlayback
  muted: boolean
}

export const initialLabState = (): LabState => ({
  mode: 'explore',
  theatre: 'carnival',
  place: 'meadow',
  night: false,
  puppet: 'wanderer',
  expression: 'happy',
  lastGesture: null,
  activeLoop: null,
  scenePlayback: 'idle',
  muted: false,
})

export type LabAction =
  | { type: 'set_mode'; mode: LabMode }
  | { type: 'set_theatre'; theatre: TheatreId }
  | { type: 'set_place'; place: PlaceId }
  | { type: 'toggle_night' }
  | { type: 'set_night'; night: boolean }
  | { type: 'set_puppet'; puppet: PuppetId }
  | { type: 'set_expression'; expression: ExpressionId }
  | { type: 'trigger_gesture'; gesture: GestureId }
  | { type: 'set_loop'; loop: LoopId | null }
  | { type: 'scene_play' }
  | { type: 'scene_pause' }
  | { type: 'scene_stop' }
  | { type: 'toggle_mute' }
  | { type: 'set_muted'; muted: boolean }

export function labReducer(state: LabState, action: LabAction): LabState {
  switch (action.type) {
    case 'set_mode':
      return {
        ...state,
        mode: action.mode,
        scenePlayback: action.mode === 'explore' ? 'idle' : state.scenePlayback,
        activeLoop: action.mode === 'scene' ? null : state.activeLoop,
      }
    case 'set_theatre':
      return { ...state, theatre: action.theatre }
    case 'set_place':
      return { ...state, place: action.place }
    case 'toggle_night':
      return { ...state, night: !state.night }
    case 'set_night':
      return { ...state, night: action.night }
    case 'set_puppet':
      return { ...state, puppet: action.puppet, expression: 'happy', lastGesture: null, activeLoop: null }
    case 'set_expression':
      return { ...state, expression: action.expression }
    case 'trigger_gesture':
      return { ...state, lastGesture: action.gesture, activeLoop: null }
    case 'set_loop':
      return { ...state, activeLoop: action.loop, lastGesture: null }
    case 'scene_play':
      return { ...state, scenePlayback: 'playing' }
    case 'scene_pause':
      return state.scenePlayback === 'playing' ? { ...state, scenePlayback: 'paused' } : state
    case 'scene_stop':
      return { ...state, scenePlayback: 'idle' }
    case 'toggle_mute':
      return { ...state, muted: !state.muted }
    case 'set_muted':
      return { ...state, muted: action.muted }
    default: {
      const _exhaustive: never = action
      return _exhaustive
    }
  }
}