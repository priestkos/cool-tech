import { describe, expect, test } from 'bun:test'
import { buildCheckpointMeta } from './checkpoints'
import { SUPPORTED_MODELS } from '@huggingface/diffusers'
import { clampSeed, paramsFromCheckpoint, validateParams } from './params'

describe('params', () => {
  const meta = buildCheckpointMeta('prism-ml/bonsai-image-ternary-4B-mlx-2bit', SUPPORTED_MODELS['prism-ml/bonsai-image-ternary-4B-mlx-2bit'])!
  const guided = buildCheckpointMeta('Qwen/Qwen-Image-2.1-Turbo', SUPPORTED_MODELS['Qwen/Qwen-Image-2.1-Turbo'])!

  test('clamps invalid seeds', () => {
    expect(clampSeed(-5)).toBe(0)
    expect(clampSeed(Number.NaN)).toBe(0)
    expect(clampSeed(Number.POSITIVE_INFINITY)).toBe(0)
    expect(clampSeed(1.9)).toBe(1)
    expect(clampSeed(0x20000000000000)).toBe(0x1fffffffffffff)
  })

  test('rounds dimensions to pipeline multiple', () => {
    const base = paramsFromCheckpoint(meta, { width: 1005, height: 1005, steps: 4, prompt: 'x', seed: 1, guidance: 1 })
    const { params, warnings } = validateParams(base, meta)
    expect(params.width % meta.stepMultiple).toBe(0)
    expect(warnings.length).toBeGreaterThan(0)
  })

  test('raises undersized dimensions to the pipeline multiple', () => {
    const { params } = validateParams(
      paramsFromCheckpoint(meta, { width: 1, height: 1, prompt: 'x', seed: 1, steps: 4, guidance: 1 }),
      meta,
    )
    expect(params.width).toBe(meta.stepMultiple)
    expect(params.height).toBe(meta.stepMultiple)
  })

  test('clamps steps and guidance', () => {
    const low = validateParams(
      paramsFromCheckpoint(guided, { steps: 0, guidance: 0.2, prompt: 'x', seed: 1 }),
      guided,
    )
    expect(low.params.steps).toBe(1)
    expect(low.params.guidance).toBe(1)
    expect(low.warnings).toContain('Steps raised to 1')
    expect(low.warnings).toContain('Guidance scale minimum is 1')

    const high = validateParams(
      paramsFromCheckpoint(guided, { steps: 140, guidance: 4, prompt: 'x', seed: 1 }),
      guided,
    )
    expect(high.params.steps).toBe(100)
    expect(high.warnings).toContain('Steps capped at 100')
  })

  test('forces guidance to 1 when the checkpoint does not support it', () => {
    const { params, warnings } = validateParams(
      paramsFromCheckpoint(meta, { guidance: 7.5, prompt: 'x', seed: 1, steps: 4 }),
      meta,
    )
    expect(params.guidance).toBe(1)
    expect(warnings.some((w) => w.includes('Guidance'))).toBe(false)
  })

  test('rejects empty prompt with warning', () => {
    const { warnings } = validateParams(paramsFromCheckpoint(meta, { prompt: '   ' }), meta)
    expect(warnings.some((w) => w.includes('empty'))).toBe(true)
  })
})