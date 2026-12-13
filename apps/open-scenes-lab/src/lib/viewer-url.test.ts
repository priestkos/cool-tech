import { describe, expect, test } from 'bun:test'
import { buildViewerPath, directorPatchUrl } from './viewer-url.ts'

describe('viewer url', () => {
  test('builds embed path with scene and weather', () => {
    const path = buildViewerPath({
      sceneId: '02a-night-laundry',
      weather: { snow: 0, rain: 0, fog: 0.5 },
      mobileCam: false,
    })
    expect(path).toContain('/viewer/stream_view.html?')
    expect(path).toContain('scene=02a-night-laundry')
    expect(path).toContain('embed=1')
    expect(path).toContain('fog=0.5')
    expect(path).toContain('ip=0')
  })

  test('director patch route is scene-scoped', () => {
    expect(directorPatchUrl('01c-dusk-corner')).toBe('/api/debug/01c-dusk-corner/patch')
  })

  test('flythrough adds its flag and leaves scene, weather, and embed in place', () => {
    const path = buildViewerPath({
      sceneId: '02a-night-laundry',
      weather: { snow: 0, rain: 0.35, fog: 0.6 },
      mobileCam: true,
      flythrough: 'carrier=1&',
    })
    const query = new URLSearchParams(path.slice(path.indexOf('?') + 1))
    expect(query.get('scene')).toBe('02a-night-laundry')
    expect(query.get('embed')).toBe('1')
    expect(query.get('rain')).toBe('0.35')
    expect(query.get('fog')).toBe('0.6')
    expect(query.get('ip')).toBe('1')
    expect(query.get('carrier')).toBe('1')
  })

  test('guided flythrough stays on the dusk scene', () => {
    const path = buildViewerPath({
      sceneId: '01c-dusk-corner',
      weather: { snow: 0, rain: 0, fog: 0 },
      flythrough: 'guided=1',
    })
    expect(path).toContain('scene=01c-dusk-corner')
    expect(path).toContain('guided=1')
  })
})