import { describe, expect, test } from 'bun:test'
import { compileMaterialPreset } from './material-presets'
import { snapshotFromFieldGraph } from './field-inspector'

describe('field inspector snapshot', () => {
  test('includes hash and uniforms from real fieldGraph', () => {
    const mat = compileMaterialPreset('water-waves', true)
    const snap = snapshotFromFieldGraph(mat.fieldGraph as never)
    expect(snap.hash.length).toBeGreaterThan(4)
    expect(snap.uniforms.some((u) => u.name === 'waveAmp')).toBe(true)
    expect(snap.wgslSurface.length).toBeGreaterThan(50)
  })
})