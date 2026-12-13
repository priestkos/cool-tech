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
})