import { describe, expect, test } from 'bun:test'
import { defaultCheckpointId, listTextToImageCheckpoints, lorasForPipeline } from './checkpoints'

describe('checkpoints', () => {
  test('lists text-to-image models sorted by footprint', () => {
    const list = listTextToImageCheckpoints()
    expect(list.length).toBeGreaterThan(3)
    expect(list[0]?.pipeline).toBe('Flux2KleinPipeline')
    expect(list.some((c) => c.id.includes('DreamLite'))).toBe(true)
  })

  test('default is smallest known bonsai 1-bit', () => {
    expect(defaultCheckpointId()).toBe('prism-ml/bonsai-image-binary-4B-mlx-1bit')
  })

  test('exposes Qwen DMD2 loras for Qwen pipeline', () => {
    const loras = lorasForPipeline('QwenImage21Pipeline')
    expect(loras.some((l) => l.id.includes('DMD2'))).toBe(true)
  })
})