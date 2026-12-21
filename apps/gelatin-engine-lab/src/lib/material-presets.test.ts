import { describe, expect, test } from 'bun:test'
import {
  MATERIAL_PRESET_META,
  compileMaterialPreset,
  defaultUniformValues,
} from './material-presets'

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

  test('default uniforms match each preset control table', () => {
    expect(defaultUniformValues('water-waves')).toEqual({
      waveAmp: 0.18,
      waveFreq: 2.8,
      chop: 0.35,
    })
    expect(defaultUniformValues('flat-plane')).toEqual({})
    for (const spec of MATERIAL_PRESET_META['terrain-fbm'].uniforms) {
      expect(defaultUniformValues('terrain-fbm')[spec.name]).toBe(spec.defaultValue)
    }
  })
})