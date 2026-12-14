import { describe, expect, test } from 'bun:test'
import { initialLabState, labReducer } from './lab-state'

describe('labReducer', () => {
  test('theatre and place selection', () => {
    let s = initialLabState()
    s = labReducer(s, { type: 'set_theatre', theatre: 'frost' })
    s = labReducer(s, { type: 'set_place', place: 'snow' })
    expect(s.theatre).toBe('frost')
    expect(s.place).toBe('snow')
  })

  test('night toggle and puppet reset', () => {
    let s = initialLabState()
    s = labReducer(s, { type: 'toggle_night' })
    expect(s.night).toBe(true)
    s = labReducer(s, { type: 'set_puppet', puppet: 'rook' })
    s = labReducer(s, { type: 'trigger_gesture', gesture: 'wave' })
    expect(s.lastGesture).toBe('wave')
    s = labReducer(s, { type: 'set_loop', loop: 'sway' })
    expect(s.puppet).toBe('rook')
    expect(s.lastGesture).toBeNull()
    expect(s.activeLoop).toBe('sway')
    s = labReducer(s, { type: 'set_puppet', puppet: 'usher' })
    expect(s.expression).toBe('happy')
    expect(s.lastGesture).toBeNull()
    expect(s.activeLoop).toBeNull()
  })

  test('scene playback and mute', () => {
    let s = initialLabState()
    s = labReducer(s, { type: 'scene_play' })
    expect(s.scenePlayback).toBe('playing')
    s = labReducer(s, { type: 'scene_pause' })
    expect(s.scenePlayback).toBe('paused')
    s = labReducer(s, { type: 'toggle_mute' })
    expect(s.muted).toBe(true)
  })
})