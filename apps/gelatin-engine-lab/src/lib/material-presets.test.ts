import { describe, expect, test } from 'bun:test'
import { compileMaterialPreset } from './material-presets'

describe('material presets', () => {
  test('water displacement compiles non-empty WGSL/GLSL/CPU', () => {
    const m = compileMaterialPreset('water-waves', true)
    expect(m.fieldGraph.wgsl.length).toBeGreaterThan(100)
    expect(m.fieldGraph.glsl.length).toBeGreaterThan(100)
    expect(typeof m.fieldGraph.cpu).toBe('function')
    expect(m.fieldGraph.hasVertexStage).toBe(true)
    expect(Function.prototype.toString.call(m.fieldGraph.cpu).length).toBeGreaterThan(20)
  })

  test('terrain displacement has vertex stage when enabled', () => {
    const on = compileMaterialPreset('terrain-fbm', true)
    const off = compileMaterialPreset('terrain-fbm', false)
    expect(on.fieldGraph.hasVertexStage).toBe(true)
    expect(off.fieldGraph.hasVertexStage).toBeFalsy()
  })

  test('flat plane has no vertex stage', () => {
    const m = compileMaterialPreset('flat-plane', false)
    expect(m.fieldGraph.hasVertexStage).toBeFalsy()
  })
})