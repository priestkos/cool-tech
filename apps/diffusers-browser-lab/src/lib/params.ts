import type { CheckpointMeta } from './checkpoints'

export interface GenerationParams {
  prompt: string
  seed: number
  width: number
  height: number
  steps: number
  guidance: number
}

export interface ParamValidation {
  params: GenerationParams
  warnings: string[]
}

export function clampSeed(seed: number): number {
  if (!Number.isFinite(seed)) return 0
  const n = Math.trunc(seed)
  if (n < 0) return 0
  if (n > 0x1fffffffffffff) return 0x1fffffffffffff
  return n
}

export function roundDownToMultiple(value: number, multiple: number, min: number): number {
  const v = Math.max(min, Math.trunc(value))
  return Math.floor(v / multiple) * multiple
}

export function validateParams(input: GenerationParams, meta: CheckpointMeta): ParamValidation {
  const warnings: string[] = []
  const width = roundDownToMultiple(input.width, meta.stepMultiple, meta.stepMultiple)
  const height = roundDownToMultiple(input.height, meta.stepMultiple, meta.stepMultiple)
  if (width !== input.width || height !== input.height) {
    warnings.push(`Rounded size to ${width}×${height} (multiple of ${meta.stepMultiple})`)
  }
  let steps = Math.trunc(input.steps)
  if (steps < 1) {
    steps = 1
    warnings.push('Steps raised to 1')
  }
  if (steps > 100) {
    steps = 100
    warnings.push('Steps capped at 100')
  }
  let guidance = input.guidance
  if (!meta.supportsGuidance) {
    guidance = 1
  } else if (guidance < 1) {
    guidance = 1
    warnings.push('Guidance scale minimum is 1')
  }
  const prompt = input.prompt.trim()
  if (!prompt) warnings.push('Prompt is empty')

  return {
    params: {
      prompt,
      seed: clampSeed(input.seed),
      width,
      height,
      steps,
      guidance,
    },
    warnings,
  }
}

export function paramsFromCheckpoint(meta: CheckpointMeta, partial?: Partial<GenerationParams>): GenerationParams {
  return {
    prompt: partial?.prompt ?? 'A serene alpine lake at dawn, mist, cinematic photo',
    seed: partial?.seed ?? 42,
    width: partial?.width ?? meta.defaultWidth,
    height: partial?.height ?? meta.defaultHeight,
    steps: partial?.steps ?? meta.defaultSteps,
    guidance: partial?.guidance ?? meta.defaultGuidance ?? 1,
  }
}