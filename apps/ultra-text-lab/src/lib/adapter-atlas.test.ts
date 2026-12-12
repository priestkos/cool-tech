import { describe, expect, test } from 'bun:test'
import { prefersCpuAtlasForAdapter } from '../scene/ultra-text-scene.ts'

describe('prefersCpuAtlasForAdapter', () => {
  test('returns boolean', async () => {
    const v = await prefersCpuAtlasForAdapter()
    expect(typeof v).toBe('boolean')
  })
})