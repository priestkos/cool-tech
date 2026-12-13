export type EffectFlags = {
  fabric: boolean
  dither: boolean
  goo: boolean
}

export type MaterialLabState = {
  effects: EffectFlags
  clothStiffness: number
  ditherPalette: number
  theme: "dark" | "light"
}

export const DEFAULT_MATERIAL_LAB_STATE: MaterialLabState = {
  effects: { fabric: true, dither: true, goo: true },
  clothStiffness: 42,
  ditherPalette: 62,
  theme: "dark",
}

export function stiffnessToFollowXY(knob: number): number {
  const t = Math.max(0, Math.min(100, knob)) / 100
  return 0.06 + t * 0.79
}

export function ditherPaletteTokens(knob: number, ditherOn: boolean): { foldShade: number; weave: number } {
  if (!ditherOn) return { foldShade: 0, weave: 0 }
  const t = Math.max(0, Math.min(100, knob)) / 100
  return {
    foldShade: 0.08 + t * 0.72,
    weave: 0.12 + t * 0.75,
  }
}

export function themeAttribute(theme: MaterialLabState["theme"]): { light: boolean } {
  return { light: theme === "light" }
}