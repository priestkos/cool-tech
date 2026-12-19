import { describe, expect, test } from 'bun:test'
import { SUPPORTED_MODELS } from '@huggingface/diffusers'
import {
  buildCheckpointMeta,
  defaultCheckpointId,
  listTextToImageCheckpoints,
  lorasForPipeline,
} from './checkpoints'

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

  test('returns no loras for an unknown pipeline', () => {
    expect(lorasForPipeline('NotAPipeline')).toEqual([])
  })

  test('ignores non-pipeline catalog entries', () => {
    const lora = SUPPORTED_MODELS['linoyts/Qwen-Image-2.1-DMD2-2steps']
    expect(lora?.kind).toBe('lora')
    expect(buildCheckpointMeta('linoyts/Qwen-Image-2.1-DMD2-2steps', lora!)).toBeNull()
  })
})