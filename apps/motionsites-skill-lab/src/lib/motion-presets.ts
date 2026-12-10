export const MOTION_PRESET_IDS = [
  "blur-rise",
  "scroll-reveal",
  "parallax",
  "type-mask",
] as const

export type MotionPresetId = (typeof MOTION_PRESET_IDS)[number]

export type MotionPreset = {
  id: MotionPresetId
  label: string
  skillRef: string
  description: string
}

export const MOTION_PRESETS: readonly MotionPreset[] = [
  {
    id: "blur-rise",
    label: "Blur-rise entrance",
    skillRef: "references/techniques/type-and-text-motion.md §1",
    description:
      "Staggered blur-rise choreography: nav → headline → sub → CTA, 0.85–1.1s expo easing, media settle zoom.",
  },
  {
    id: "scroll-reveal",
    label: "Scroll reveal",
    skillRef: "references/techniques/scroll.md §1",
    description:
      "IntersectionObserver once-reveal: opacity 0 → 1, y 30px, 0.7s, threshold 0.15 with staggered delays.",
  },
  {
    id: "parallax",
    label: "Parallax depth",
    skillRef: "references/craft.md (layering) + scroll handlers",
    description:
      "rAF-throttled scroll mapping: background plane drifts slower than foreground copy for depth.",
  },
  {
    id: "type-mask",
    label: "Masked line rise",
    skillRef: "references/techniques/type-and-text-motion.md §2 (in-mask)",
    description:
      "Headline lines rise from 110% inside overflow-hidden masks; rest state stays visible if JS fails.",
  },
] as const

export function getMotionPreset(id: MotionPresetId): MotionPreset {
  const preset = MOTION_PRESETS.find((p) => p.id === id)
  if (!preset) throw new Error(`Unknown motion preset: ${id}`)
  return preset
}

export function isMotionPresetId(value: string): value is MotionPresetId {
  return (MOTION_PRESET_IDS as readonly string[]).includes(value)
}