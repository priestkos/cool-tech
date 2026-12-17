export type PlaybackState = {
  playing: boolean
  timeSeconds: number
}

export const LOOP_SECONDS = 3

export function createPlayback(initialTime = 1.2): PlaybackState {
  return { playing: false, timeSeconds: initialTime }
}

export function togglePlayback(state: PlaybackState): PlaybackState {
  return { ...state, playing: !state.playing }
}

export function pausePlayback(state: PlaybackState): PlaybackState {
  if (!state.playing) return state
  return { ...state, playing: false }
}

export function scrubTime(state: PlaybackState, timeSeconds: number): PlaybackState {
  const clamped = Math.min(LOOP_SECONDS, Math.max(0, timeSeconds))
  return { ...state, timeSeconds: clamped, playing: false }
}

export function advanceTime(
  state: PlaybackState,
  deltaSeconds: number,
  loopSeconds = LOOP_SECONDS,
): PlaybackState {
  if (!state.playing) return state
  let next = state.timeSeconds + deltaSeconds
  if (next >= loopSeconds) next %= loopSeconds
  return { ...state, timeSeconds: next }
}