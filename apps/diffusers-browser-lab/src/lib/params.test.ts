import { describe, expect, test } from 'bun:test'
import { buildCheckpointMeta } from './checkpoints'
import { SUPPORTED_MODELS } from '@huggingface/diffusers'
import { clampSeed, paramsFromCheckpoint, validateParams } from './params'

describe('params', () => {
  const meta = buildCheckpointMeta('prism-ml/bonsai-image-ternary-4B-mlx-2bit', SUPPORTED_MODELS['prism-ml/bonsai-image-ternary-4B-mlx-2bit'])!

  test('clamps invalid seeds', () => {
    expect(clampSeed(-5)).toBe(0)
    expect(clampSeed(Number.NaN)).toBe(0)
  })

  test('rounds dimensions to pipeline multiple', () => {
    const base = paramsFromCheckpoint(meta, { width: 1005, height: 1005, steps: 4, prompt: 'x', seed: 1, guidance: 1 })
    const { params, warnings } = validateParams(base, meta)
    expect(params.width % meta.stepMultiple).toBe(0)
    expect(warnings.length).toBeGreaterThan(0)
  })

  test('rejects empty prompt with warning', () => {
    const { warnings } = validateParams(paramsFromCheckpoint(meta, { prompt: '   ' }), meta)
    expect(warnings.some((w) => w.includes('empty'))).toBe(true)
  })
})