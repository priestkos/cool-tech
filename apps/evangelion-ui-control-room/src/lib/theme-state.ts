import type { EvaTheme } from '@components/evangelion/theme'

export const THEME_ORDER: EvaTheme[] = ['original', 'modern', 'mono']

export function nextTheme(current: EvaTheme): EvaTheme {
  const i = THEME_ORDER.indexOf(current)
  const next = i < 0 ? 0 : (i + 1) % THEME_ORDER.length
  return THEME_ORDER[next]!
}