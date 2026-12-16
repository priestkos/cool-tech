import { describe, expect, test } from 'bun:test'
import { defaultLayoutForPreset } from './lab-options'

describe('defaultLayoutForPreset', () => {
  test('engine keeps the renderer default', () => {
    expect(defaultLayoutForPreset('engine')).toBeUndefined()
  })

  test('named presets pass through', () => {
    expect(defaultLayoutForPreset('layered')).toBe('layered')
    expect(defaultLayoutForPreset('tree')).toBe('tree')
    expect(defaultLayoutForPreset('radial')).toBe('radial')
  })
})
