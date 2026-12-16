import { describe, expect, test } from 'bun:test'
import {
  initReplay,
  isStreamComplete,
  replayPause,
  replayPlay,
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
})