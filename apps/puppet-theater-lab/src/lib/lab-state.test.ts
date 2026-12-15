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

  test('explore drops scene playback and scene drops the loop', () => {
    let s = initialLabState()
    s = labReducer(s, { type: 'set_loop', loop: 'dance' })
    s = labReducer(s, { type: 'scene_play' })
    s = labReducer(s, { type: 'set_mode', mode: 'scene' })
    expect(s.mode).toBe('scene')
    expect(s.scenePlayback).toBe('playing')
    expect(s.activeLoop).toBeNull()
    s = labReducer(s, { type: 'set_mode', mode: 'explore' })
    expect(s.mode).toBe('explore')
    expect(s.scenePlayback).toBe('idle')
    expect(s.activeLoop).toBeNull()
  })

  test('pause does nothing unless the scene is playing', () => {
    const idle = initialLabState()
    expect(labReducer(idle, { type: 'scene_pause' }).scenePlayback).toBe('idle')
    const playing = labReducer(idle, { type: 'scene_play' })
    const paused = labReducer(playing, { type: 'scene_pause' })
    expect(paused.scenePlayback).toBe('paused')
    expect(labReducer(paused, { type: 'scene_pause' })).toBe(paused)
    expect(labReducer(playing, { type: 'scene_stop' }).scenePlayback).toBe('idle')
    expect(labReducer(paused, { type: 'scene_play' }).scenePlayback).toBe('playing')
  })

  test('a gesture clears the loop and stopping the loop clears the gesture', () => {
    let s = initialLabState()
    s = labReducer(s, { type: 'set_loop', loop: 'float' })
    s = labReducer(s, { type: 'trigger_gesture', gesture: 'bow' })
    expect(s.lastGesture).toBe('bow')
    expect(s.activeLoop).toBeNull()
    s = labReducer(s, { type: 'set_loop', loop: null })
    expect(s.activeLoop).toBeNull()
    expect(s.lastGesture).toBeNull()
  })
})