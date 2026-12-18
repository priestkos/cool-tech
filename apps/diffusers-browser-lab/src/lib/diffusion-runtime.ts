import type { CheckpointMeta, LoraPreset } from './checkpoints'
import type { GenerationParams } from './params'
import type { LoadProgressEvent } from '@huggingface/diffusers'
import { reduceLoadProgress, type LoadProgressState } from './load-progress'
import {
  createGenerationTimingState,
  finishGenerationTiming,
  recordDenoiseStep,
  startGenerationTiming,
  type GenerationTimingState,
} from './generation-timing'

export type PipeInstance = object & { dispose(): Promise<void> }

export interface RuntimeCallbacks {
  onLoadProgress?: (state: LoadProgressState) => void
  onTiming?: (state: GenerationTimingState) => void
  onStatus?: (message: string) => void
}

async function loadDiffusers() {
  return import('@huggingface/diffusers')
}

export async function checkModelAvailability(modelId: string): Promise<{ ok: boolean; reason?: string }> {
  const { DiffusionPipeline } = await loadDiffusers()
  return DiffusionPipeline.checkAvailability(modelId)
}

export async function createPipeline(
  modelId: string,
  meta: CheckpointMeta,
  hfToken: string | null,
  signal: AbortSignal,
  onLoad: (event: LoadProgressEvent) => void,
): Promise<PipeInstance> {
  const lib = await loadDiffusers()
  let loadState = { byComponent: {}, lastEvent: null } as LoadProgressState
  const progress_callback = (event: LoadProgressEvent) => {
    loadState = reduceLoadProgress(loadState, event)
    onLoad(event)
  }

  const tokenOpt = hfToken ? { token: hfToken } : {}

  if (meta.isModular) {
    const pipe = await lib.ModularPipeline.from_pretrained(modelId, {
      progress_callback,
      signal,
      ...tokenOpt,
    })
    await pipe.load_components()
    return pipe
  }

  const pipe = await lib.DiffusionPipeline.from_pretrained(modelId, {
    progress_callback,
    signal,
    ...tokenOpt,
  })
  return pipe as PipeInstance
}

export async function applyLora(pipe: PipeInstance, lora: LoraPreset): Promise<void> {
  const p = pipe as {
    load_lora_weights?: (path: string, options?: { weight_name?: string }) => Promise<void>
  }
  if (!p.load_lora_weights) throw new Error('This pipeline does not support LoRA in this preview')
  await p.load_lora_weights(lora.id, lora.weightName ? { weight_name: lora.weightName } : undefined)
}

export async function runGeneration(
  pipe: PipeInstance,
  meta: CheckpointMeta,
  params: GenerationParams,
  signal: AbortSignal,
  callbacks: RuntimeCallbacks,
  lora: LoraPreset | null,
): Promise<{ png: Blob; timing: GenerationTimingState }> {
  const lib = await loadDiffusers()
  let timing = createGenerationTimingState()
  timing = startGenerationTiming(timing, 'generating')
  callbacks.onTiming?.(timing)

  if (lora) {
    callbacks.onStatus?.(`Loading LoRA ${lora.label}…`)
    await applyLora(pipe, lora)
  }

  const generator = new lib.Generator().manual_seed(params.seed)
  const progress_callback = (
    stage: string,
    step?: number,
    total?: number,
    detail?: { readonly message: string; readonly residency?: { liveBytes: number; peakBytes: number } },
  ) => {
    if (stage === 'denoise' && step !== undefined && total !== undefined) {
      const ms = detail?.message.match(/(\d+(?:\.\d+)?)\s*ms/)
      const detailMs = ms ? Number.parseFloat(ms[1]) : undefined
      timing = recordDenoiseStep(timing, step, total, detailMs)
      callbacks.onTiming?.(timing)
      callbacks.onStatus?.(`Denoising step ${step} / ${total}`)
    } else {
      callbacks.onStatus?.(detail?.message ?? `Stage: ${stage}`)
    }
  }

  const callOpts: Record<string, unknown> = {
    prompt: params.prompt,
    width: params.width,
    height: params.height,
    num_inference_steps: lora?.steps ?? params.steps,
    generator,
    progress_callback,
    signal,
  }

  if (meta.supportsGuidance && meta.pipeline === 'QwenImage21Pipeline') {
    callOpts.true_cfg_scale = params.guidance
  } else if (meta.supportsGuidance && meta.pipeline === 'Ideogram46Pipeline') {
    callOpts.guidance_scale = params.guidance
  }

  const runner = pipe as (opts: Record<string, unknown>) => Promise<{ images?: unknown[] } | unknown[]>
  const result = await runner(callOpts)
  const images = Array.isArray(result) ? result : (result.images as { toBlob(): Promise<Blob> }[])
  const first = images[0]
  if (!first || typeof (first as { toBlob?: () => Promise<Blob> }).toBlob !== 'function') {
    throw new Error('Pipeline returned no image')
  }
  const png = await (first as { toBlob(): Promise<Blob> }).toBlob()
  timing = finishGenerationTiming(timing, 'done')
  callbacks.onTiming?.(timing)
  return { png, timing }
}

export async function disposePipeline(pipe: PipeInstance | null): Promise<void> {
  if (!pipe) return
  await pipe.dispose()
}