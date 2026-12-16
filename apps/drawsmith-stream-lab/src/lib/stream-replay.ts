/** Split simulated LLM text into replay tokens (words, punctuation, whitespace). */
export function tokenizeStream(text: string): readonly string[] {
  if (!text) return []
  const parts = text.match(/\s+|[^\s]+/g)
  return parts ?? []
}

export type ReplayStatus = 'idle' | 'playing' | 'paused' | 'complete'

export type StreamReplayState = {
  tokens: readonly string[]
  tokenIndex: number
  status: ReplayStatus
  intervalMs: number
}

export const INITIAL_REPLAY: StreamReplayState = {
  tokens: [],
  tokenIndex: 0,
  status: 'idle',
  intervalMs: 40,
}

export function revealedText(state: StreamReplayState): string {
  if (state.tokenIndex <= 0) return ''
  return state.tokens.slice(0, state.tokenIndex).join('')
}

export function isStreamComplete(state: StreamReplayState): boolean {
  return state.tokenIndex >= state.tokens.length && state.tokens.length > 0
}

export function replayProgress(state: StreamReplayState): number {
  if (state.tokens.length === 0) return 0
  return Math.min(1, state.tokenIndex / state.tokens.length)
}

export function initReplay(fullText: string, intervalMs: number): StreamReplayState {
  return {
    tokens: tokenizeStream(fullText),
    tokenIndex: 0,
    status: 'idle',
    intervalMs,
  }
}

export function replayRestart(state: StreamReplayState): StreamReplayState {
  return { ...state, tokenIndex: 0, status: 'idle' }
}

export function replayPlay(state: StreamReplayState): StreamReplayState {
  if (state.tokens.length === 0) return state
  if (isStreamComplete(state)) {
    return { ...state, tokenIndex: 0, status: 'playing' }
  }
  return { ...state, status: 'playing' }
}

export function replayPause(state: StreamReplayState): StreamReplayState {
  if (state.status !== 'playing') return state
  return { ...state, status: 'paused' }
}

export function replayStep(state: StreamReplayState): StreamReplayState {
  if (state.tokens.length === 0) return state
  const nextIndex = Math.min(state.tokenIndex + 1, state.tokens.length)
  const complete = nextIndex >= state.tokens.length
  return {
    ...state,
    tokenIndex: nextIndex,
    status: complete ? 'complete' : 'paused',
  }
}

export function replayTick(state: StreamReplayState): StreamReplayState {
  if (state.status !== 'playing') return state
  if (state.tokens.length === 0) return state
  const nextIndex = Math.min(state.tokenIndex + 1, state.tokens.length)
  const complete = nextIndex >= state.tokens.length
  return {
    ...state,
    tokenIndex: nextIndex,
    status: complete ? 'complete' : 'playing',
  }
}

export function setReplaySpeed(state: StreamReplayState, intervalMs: number): StreamReplayState {
  const clamped = Math.max(8, Math.min(500, intervalMs))
  return { ...state, intervalMs: clamped }
}