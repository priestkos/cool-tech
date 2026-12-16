import { describe, expect, test } from 'bun:test'
import {
  initReplay,
  isStreamComplete,
  replayPause,
  replayPlay,
  replayProgress,
  replayRestart,
  replayStep,
  replayTick,
  revealedText,
  setReplaySpeed,
  tokenizeStream,
} from './stream-replay'

describe('tokenizeStream', () => {
  test('splits words and whitespace', () => {
    expect(tokenizeStream('hi there')).toEqual(['hi', ' ', 'there'])
    expect(tokenizeStream('')).toEqual([])
  })
})

describe('stream replay controls', () => {
  const text = 'one two'

  test('step reveals tokens', () => {
    let state = initReplay(text, 30)
    state = replayStep(state)
    expect(revealedText(state)).toBe('one')
    state = replayStep(state)
    expect(revealedText(state)).toBe('one ')
    state = replayStep(state)
    expect(revealedText(state)).toBe('one two')
    expect(isStreamComplete(state)).toBe(true)
  })

  test('play tick advances while playing', () => {
    let state = initReplay(text, 30)
    state = replayPlay(state)
    state = replayTick(state)
    expect(revealedText(state)).toBe('one')
    state = replayPause(state)
    state = replayTick(state)
    expect(revealedText(state)).toBe('one')
  })

  test('restart resets index', () => {
    let state = initReplay(text, 30)
    state = replayStep(state)
    state = replayRestart(state)
    expect(revealedText(state)).toBe('')
  })

  test('speed clamps interval', () => {
    const state = setReplaySpeed(initReplay(text, 30), 2)
    expect(state.intervalMs).toBe(8)
    const slow = setReplaySpeed(state, 900)
    expect(slow.intervalMs).toBe(500)
  })

  test('empty text does not play, step, or complete', () => {
    const state = initReplay('', 30)
    expect(replayPlay(state)).toBe(state)
    expect(replayTick(state)).toBe(state)
    expect(replayStep(state)).toBe(state)
    expect(replayPause(state)).toBe(state)
    expect(isStreamComplete(state)).toBe(false)
    expect(replayProgress(state)).toBe(0)
  })

  test('pause is a no-op unless the replay is playing', () => {
    const state = initReplay(text, 30)
    expect(replayPause(state)).toBe(state)
  })

  test('play after the stream finishes restarts from the first token', () => {
    let state = initReplay(text, 30)
    while (!isStreamComplete(state)) state = replayStep(state)
    expect(replayProgress(state)).toBe(1)
    state = replayPlay(state)
    expect(state.status).toBe('playing')
    expect(state.tokenIndex).toBe(0)
    expect(revealedText(state)).toBe('')
  })
})