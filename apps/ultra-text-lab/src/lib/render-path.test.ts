import { describe, expect, test } from 'bun:test'
import { describeRenderPath, estimateDevicePxPerEm } from './render-path.ts'

describe('render-path', () => {
  test('SDF when small em on auto', () => {
    const r = describeRenderPath({
      textBackend: 'auto',
      switchableGlyphs: 10,
      colorGlyphs: 0,
      shapes: 0,
      devicePxPerEm: 40,
      sdfBelowPx: 96,
    })
    expect(r.zoomBand).toBe('sdf-small')
  })

  test('Windfoil when shapes present', () => {
    const r = describeRenderPath({
      textBackend: 'auto',
      switchableGlyphs: 0,
      colorGlyphs: 0,
      shapes: 2,
      devicePxPerEm: 200,
      sdfBelowPx: 96,
    })
    expect(r.headline).toContain('Windfoil')
  })

  test('estimateDevicePxPerEm grows when camera closer', () => {
    const far = estimateDevicePxPerEm(24, 1, 2000, Math.PI / 4, 900)
    const near = estimateDevicePxPerEm(24, 1, 400, Math.PI / 4, 900)
    expect(near).toBeGreaterThan(far)
  })
})