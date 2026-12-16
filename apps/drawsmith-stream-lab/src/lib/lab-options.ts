import type { Colors } from '@drawsmith/core/theme'
import type { DefaultLayout } from '@drawsmith/core'

export type ColorMode = Colors

export const COLOR_MODES: readonly { value: ColorMode; label: string }[] = [
  { value: 'page', label: 'Page theme' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

export type SettleMode = 'fresh' | 'keep'

export const SETTLE_MODES: readonly { value: SettleMode; label: string }[] = [
  { value: 'fresh', label: 'Relayout when stream ends' },
  { value: 'keep', label: 'Keep grown layout' },
]

export type LayoutPreset = 'engine' | 'layered' | 'tree' | 'radial'

export const LAYOUT_PRESETS: readonly { value: LayoutPreset; label: string }[] = [
  { value: 'engine', label: 'Engine default' },
  { value: 'layered', label: 'Layered' },
  { value: 'tree', label: 'Tree' },
  { value: 'radial', label: 'Radial mind-map' },
]

export function defaultLayoutForPreset(preset: LayoutPreset): DefaultLayout | undefined {
  switch (preset) {
    case 'engine':
      return undefined
    case 'layered':
      return 'layered'
    case 'tree':
      return 'tree'
    case 'radial':
      return 'radial'
    default: {
      const _exhaustive: never = preset
      return _exhaustive
    }
  }
}

export type LabMode = 'stream' | 'editor'