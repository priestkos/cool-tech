import { describe, expect, test } from 'bun:test'
import { SCENE_CATALOG } from './scene-catalog'
import { clampParam, initialLabState, labReducer } from './lab-state'

describe('scene catalog', () => {
  test('lists multiple upstream packs', () => {
    const packs = new Set(SCENE_CATALOG.map((s) => s.pack))
    expect(packs.has('hello')).toBe(true)
    expect(packs.has('growth')).toBe(true)
    expect(packs.has('destruction')).toBe(true)
    expect(packs.has('erosion')).toBe(true)
  })
})

describe('clampParam', () => {
  test('clamps high and low', () => {
    expect(clampParam(0, 1, -2)).toBe(0)
    expect(clampParam(0, 1, 2)).toBe(1)
    expect(clampParam(0, 1, 0.4)).toBe(0.4)
  })
})

describe('labReducer', () => {
  test('playback and scene switch', () => {
    let s = initialLabState('hello-hills', { ripple: 0.1 })
    s = labReducer(s, { type: 'play' })
    s = labReducer(s, { type: 'pause' })
    expect(s.playback).toBe('paused')
    s = labReducer(s, { type: 'restart' })
    expect(s.playback).toBe('playing')
    s = labReducer(s, { type: 'set_scene', sceneId: 'growth-veins', paramDefaults: { speed: 1 } })
    expect(s.sceneId).toBe('growth-veins')
    expect(s.viewerReady).toBe(false)
  })

  test('viewer stats', () => {
    const s0 = initialLabState('erosion-world', { rain: 0.5 })
    const s1 = labReducer(s0, {
      type: 'viewer_stats',
      fps: 58,
      backend: 'webgpu',
      ready: true,
      checks: '12/12 checks',
    })
    expect(s1.fps).toBe(58)
    expect(s1.backend).toBe('webgpu')
    expect(s1.checksSummary).toBe('12/12 checks')
  })
})