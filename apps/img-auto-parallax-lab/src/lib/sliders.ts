export const STRENGTH_MIN = 0
export const STRENGTH_MAX = 0.3
export const STRENGTH_DEFAULT = 0.03

export const FOCUS_BLUR_MIN = 0
export const FOCUS_BLUR_MAX = 1
export const FOCUS_BLUR_DEFAULT = 0

export function clampStrength(value: number): number {
  return Math.min(STRENGTH_MAX, Math.max(STRENGTH_MIN, value))
}

export function clampFocusBlur(value: number): number {
  return Math.min(FOCUS_BLUR_MAX, Math.max(FOCUS_BLUR_MIN, value))
}

/** Map slider UI percent (0–100) to strength. */
export function strengthFromSlider(percent: number): number {
  return clampStrength((percent / 100) * STRENGTH_MAX)
}

export function sliderFromStrength(strength: number): number {
  return (clampStrength(strength) / STRENGTH_MAX) * 100
}