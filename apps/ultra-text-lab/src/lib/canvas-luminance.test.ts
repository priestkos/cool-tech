import { describe, expect, test } from 'bun:test'
import { meanCanvasLuminance, MIN_MEAN_LUMA_FOR_VISIBLE_RENDER } from './canvas-luminance.ts'

describe('canvas-luminance', () => {
  test('threshold constant', () => {
    expect(MIN_MEAN_LUMA_FOR_VISIBLE_RENDER).toBe(8)
  })

  test('meanCanvasLuminance on synthetic ImageData', () => {
    const data = new Uint8ClampedArray(16)
    for (let i = 0; i < 16; i += 4) {
      data[i] = 232
      data[i + 1] = 244
      data[i + 2] = 255
      data[i + 3] = 255
    }
    const ctx = {
      getImageData: () => ({ data }),
    } as unknown as CanvasRenderingContext2D
    const lit = meanCanvasLuminance(ctx, 2, 2)
    expect(lit).toBeGreaterThan(MIN_MEAN_LUMA_FOR_VISIBLE_RENDER)
  })
})