import { describe, expect, test } from 'bun:test'
import { defaultSceneId, SCENE_CATALOG, sceneById, viewerPath } from './scene-catalog'
import { clampParam, initialLabState, labReducer } from './lab-state'
import { summarizeChecks } from './viewer-checks'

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

  test('pause is a no-op unless playing, and a later stats message keeps the check summary', () => {
    const idle = initialLabState('hello-hills', { ripple: 0.1 })
    const paused = labReducer({ ...idle, playback: 'paused' }, { type: 'pause' })
    expect(paused.playback).toBe('paused')
    expect(labReducer(paused, { type: 'pause' })).toBe(paused)

    const withChecks = labReducer(paused, {
      type: 'viewer_stats',
      fps: 30,
      backend: 'webgl2',
      ready: true,
      checks: '2/4 in-graph checks passed',
    })
    const kept = labReducer(withChecks, {
      type: 'viewer_stats',
      fps: 31,
      backend: 'webgl2',
      ready: true,
    })
    expect(kept.checksSummary).toBe('2/4 in-graph checks passed')
    const explicitNull = labReducer(withChecks, {
      type: 'viewer_stats',
      fps: 31,
      backend: 'webgl2',
      ready: true,
      checks: null,
    })
    expect(explicitNull.checksSummary).toBe('2/4 in-graph checks passed')
  })

  test('set_param keeps sibling params and set_scene resets viewer stats', () => {
    let s = initialLabState('hello-hills', { ripple: 0.12, sun: 35 })
    s = labReducer(s, { type: 'set_param', id: 'ripple', value: 0.2 })
    expect(s.params).toEqual({ ripple: 0.2, sun: 35 })
    s = labReducer(s, {
      type: 'viewer_stats',
      fps: 40,
      backend: 'webgpu',
      ready: true,
      checks: '1/1 in-graph checks passed',
    })
    s = labReducer(s, { type: 'set_scene', sceneId: 'hello-city', paramDefaults: { sun: 25 } })
    expect(s).toMatchObject({
      sceneId: 'hello-city',
      playback: 'playing',
      params: { sun: 25 },
      fps: 0,
      backend: 'none',
      viewerReady: false,
      checksSummary: null,
    })
  })
})

describe('viewer path', () => {
  test('embed query is always set and scene query only when the catalog has one', () => {
    expect(defaultSceneId()).toBe('hello-hills')
    expect(sceneById('missing')).toBeUndefined()
    const hello = sceneById('hello-hills')
    const growth = sceneById('growth-veins')
    expect(hello).toBeDefined()
    expect(growth).toBeDefined()
    expect(viewerPath(hello!, '/apps/daedala-sim-lab/')).toBe(
      '/apps/daedala-sim-lab/packs/hello/web/index.html?embed=1&scene=hello',
    )
    expect(viewerPath(growth!, '/apps/daedala-sim-lab/')).toBe(
      '/apps/daedala-sim-lab/packs/growth/web/index.html?embed=1',
    )
    expect(viewerPath({ ...growth!, sceneQuery: '' }, '/base/')).toBe(
      '/base/packs/growth/web/index.html?embed=1',
    )
  })
})

describe('summarizeChecks', () => {
  test('counts passing checks and ignores empty payloads', () => {
    expect(summarizeChecks(null)).toBeNull()
    expect(summarizeChecks([])).toBeNull()
    expect(summarizeChecks({ checks: [] })).toBeNull()
    expect(summarizeChecks({ checks: 'nope' })).toBeNull()
    expect(
      summarizeChecks({
        checks: [{ ok: true }, { ok: false }, {}],
      }),
    ).toBe('1/3 in-graph checks passed')
  })
})