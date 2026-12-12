export type LabPresetId = 'heading' | 'paragraph' | 'ui-panel'

export interface PresetBlock {
  tag: 'h1' | 'p' | 'div' | 'span'
  text: string
  className?: string
  depth?: number
  isRect?: boolean
}

export interface LabPreset {
  id: LabPresetId
  label: string
  width: number
  blocks: PresetBlock[]
  /** Inline SVG string (captured when svg: true). */
  inlineSvg?: string
}

const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
  <path fill="#7cf0ff" d="M24 4L44 42H4Z"/>
  <circle cx="24" cy="22" r="6" fill="#1a1f2e"/>
</svg>`

export const PRESETS: Record<LabPresetId, LabPreset> = {
  heading: {
    id: 'heading',
    label: 'Heading',
    width: 560,
    blocks: [
      { tag: 'h1', text: 'Ultra-Text Lab', className: 'preset-heading', depth: 8 },
      { tag: 'p', text: 'SDF · Slug · Windfoil — live from HTML/CSS', className: 'preset-sub', depth: 4 },
    ],
  },
  paragraph: {
    id: 'paragraph',
    label: 'Paragraph',
    width: 520,
    blocks: [
      {
        tag: 'p',
        text: 'Real browser layout drives a single WebGPU draw call. Zoom to see hybrid Slug + SDF size switching. Emoji stay vector: ✨ 🚀',
        className: 'preset-body',
        depth: 6,
      },
    ],
  },
  'ui-panel': {
    id: 'ui-panel',
    label: 'UI panel',
    width: 420,
    blocks: [
      { tag: 'div', text: '', isRect: true, className: 'preset-panel', depth: 0 },
      { tag: 'span', text: 'Status', className: 'preset-label', depth: 10 },
      { tag: 'p', text: 'WebGPU text + HUD', className: 'preset-panel-title', depth: 12 },
      { tag: 'p', text: 'Latency 2.4 ms · OK', className: 'preset-panel-meta', depth: 8 },
    ],
    inlineSvg: LOGO_SVG,
  },
}

export function getPreset(id: LabPresetId): LabPreset {
  return PRESETS[id]
}