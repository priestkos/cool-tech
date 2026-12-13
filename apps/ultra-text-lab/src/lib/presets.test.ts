import { describe, expect, test } from 'bun:test'
import { getPreset } from './presets.ts'

describe('presets', () => {
  test('heading preset has blocks', () => {
    const p = getPreset('heading')
    expect(p.blocks.length).toBeGreaterThan(0)
    expect(p.blocks[0]?.tag).toBe('h1')
  })

  test('ui-panel includes inline svg', () => {
    expect(getPreset('ui-panel').inlineSvg).toContain('<svg')
  })
})