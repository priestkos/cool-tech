import type { SupportedModel } from '@huggingface/diffusers'
import { SUPPORTED_MODELS } from '@huggingface/diffusers'

export type CheckpointKind = 'text-to-image' | 'other'

export interface CheckpointMeta {
  id: string
  pipeline: string
  kind: CheckpointKind
  label: string
  footprintNote: string
  defaultWidth: number
  defaultHeight: number
  defaultSteps: number
  defaultGuidance: number | null
  stepMultiple: number
  supportsGuidance: boolean
  isModular: boolean
  ggufFiles?: readonly string[]
  licenseNote: string
}

const TEXT_TO_IMAGE_PIPELINES = new Set([
  'Flux2KleinPipeline',
  'QwenImage21Pipeline',
  'Flux3DistilledModularPipeline',
  'DreamLiteMobilePipeline',
  'Ideogram46Pipeline',
])

/** Approximate download sizes (GB) from upstream AGENTS.md / docs — for UI sorting only. */
const FOOTPRINT_GB: Record<string, number> = {
  'prism-ml/bonsai-image-binary-4B-mlx-1bit': 2.8,
  'prism-ml/bonsai-image-ternary-4B-mlx-2bit': 3.9,
  'carlofkl/DreamLite-mobile': 3.6,
  'unsloth/Qwen-Image-2.1-Turbo-GGUF': 9.3,
  'unsloth/Qwen-Image-2.1-GGUF': 12,
  'Qwen/Qwen-Image-2.1-Turbo': 8,
  'unsloth/flux-3-image-klein-GGUF': 13.1,
  'ideogram-ai/Ideogram-4.6-dev-nf4': 9.7,
}

export interface LoraPreset {
  id: string
  pipeline: string
  label: string
  steps: number
  weightName?: string
  licenseNote: string
}

export const LORA_PRESETS: LoraPreset[] = [
  {
    id: 'linoyts/Qwen-Image-2.1-DMD2-2steps',
    pipeline: 'QwenImage21Pipeline',
    label: 'Qwen DMD2 (2 steps)',
    steps: 2,
    weightName: 'pytorch_lora_weights_v1_5.safetensors',
    licenseNote: 'Check LoRA repo license',
  },
  {
    id: 'linoyts/Qwen-Image-2.1-DMD2-1step',
    pipeline: 'QwenImage21Pipeline',
    label: 'Qwen DMD2 (1 step)',
    steps: 1,
    weightName: 'qwen21_1step_dual_critic.safetensors',
    licenseNote: 'Check LoRA repo license',
  },
  {
    id: 'Kijai/WanVideo_comfy',
    pipeline: 'WanPipeline',
    label: 'Wan CausVid (4 steps, video)',
    steps: 4,
    weightName: 'Wan21_CausVid_bidirect2_T2V_1_3B_lora_rank32.safetensors',
    licenseNote: 'Non-commercial',
  },
  {
    id: 'linoyts/Ideogram-4.6-dev-DMD2-2steps',
    pipeline: 'Ideogram46Pipeline',
    label: 'Ideogram DMD2 (2 steps)',
    steps: 2,
    weightName: 'pytorch_lora_weights.safetensors',
    licenseNote: 'Non-commercial',
  },
]

function pipelineDefaults(pipeline: string, modelId: string): Pick<
  CheckpointMeta,
  'defaultWidth' | 'defaultHeight' | 'defaultSteps' | 'defaultGuidance' | 'stepMultiple' | 'supportsGuidance' | 'isModular'
> {
  switch (pipeline) {
    case 'Flux2KleinPipeline':
      return {
        defaultWidth: 1024,
        defaultHeight: 1024,
        defaultSteps: 4,
        defaultGuidance: null,
        stepMultiple: 16,
        supportsGuidance: false,
        isModular: false,
      }
    case 'DreamLiteMobilePipeline':
      return {
        defaultWidth: 1024,
        defaultHeight: 1024,
        defaultSteps: 4,
        defaultGuidance: null,
        stepMultiple: 8,
        supportsGuidance: false,
        isModular: false,
      }
    case 'QwenImage21Pipeline':
      return {
        defaultWidth: 1024,
        defaultHeight: 1024,
        defaultSteps: modelId.includes('Turbo') ? 8 : 40,
        defaultGuidance: 4,
        stepMultiple: 32,
        supportsGuidance: true,
        isModular: false,
      }
    case 'Flux3DistilledModularPipeline':
      return {
        defaultWidth: 1024,
        defaultHeight: 1024,
        defaultSteps: 16,
        defaultGuidance: null,
        stepMultiple: 16,
        supportsGuidance: false,
        isModular: true,
      }
    case 'Ideogram46Pipeline':
      return {
        defaultWidth: 2048,
        defaultHeight: 2048,
        defaultSteps: 12,
        defaultGuidance: 1,
        stepMultiple: 16,
        supportsGuidance: true,
        isModular: false,
      }
    default:
      return {
        defaultWidth: 1024,
        defaultHeight: 1024,
        defaultSteps: 20,
        defaultGuidance: 7.5,
        stepMultiple: 8,
        supportsGuidance: true,
        isModular: false,
      }
  }
}

function licenseFor(id: string): string {
  if (id.includes('DreamLite') || id.includes('carlofkl')) return 'CC BY-NC 4.0'
  if (id.includes('ideogram')) return 'Ideogram NC, gated'
  if (id.includes('flux-3') || id.includes('black-forest-labs')) return 'FLUX Kommunity'
  if (id.includes('Qwen') || id.includes('qwen')) return 'Qwen research'
  if (id.includes('prism-ml') || id.includes('bonsai')) return 'Apache-2.0'
  return 'See model card'
}

function labelFor(id: string): string {
  const short = id.split('/').pop() ?? id
  return short.replace(/-/g, ' ')
}

export function buildCheckpointMeta(id: string, entry: SupportedModel): CheckpointMeta | null {
  if (entry.kind !== 'pipeline') return null
  const kind: CheckpointKind = TEXT_TO_IMAGE_PIPELINES.has(entry.pipeline) ? 'text-to-image' : 'other'
  const defaults = pipelineDefaults(entry.pipeline, id)
  const gb = FOOTPRINT_GB[id]
  const quant =
    entry.kind === 'pipeline' && 'gguf' in entry && entry.gguf?.length
      ? `GGUF default: ${entry.gguf[0]}`
      : entry.pipeline === 'Flux2KleinPipeline'
        ? 'MLX quantized (Bonsai)'
        : 'Hub safetensors stream'
  return {
    id,
    pipeline: entry.pipeline,
    kind,
    label: labelFor(id),
    footprintNote: gb ? `~${gb} GB download · ${quant}` : quant,
    licenseNote: licenseFor(id),
    ggufFiles: entry.kind === 'pipeline' && 'gguf' in entry ? entry.gguf : undefined,
    ...defaults,
  }
}

export function listTextToImageCheckpoints(): CheckpointMeta[] {
  const out: CheckpointMeta[] = []
  for (const [id, entry] of Object.entries(SUPPORTED_MODELS)) {
    const meta = buildCheckpointMeta(id, entry)
    if (meta?.kind === 'text-to-image') out.push(meta)
  }
  out.sort((a, b) => (FOOTPRINT_GB[a.id] ?? 99) - (FOOTPRINT_GB[b.id] ?? 99))
  return out
}

export function defaultCheckpointId(): string {
  const list = listTextToImageCheckpoints()
  return list[0]?.id ?? 'prism-ml/bonsai-image-binary-4B-mlx-1bit'
}

export function lorasForPipeline(pipeline: string): LoraPreset[] {
  return LORA_PRESETS.filter((l) => {
    if (l.pipeline !== pipeline) return false
    return l.id in SUPPORTED_MODELS
  })
}