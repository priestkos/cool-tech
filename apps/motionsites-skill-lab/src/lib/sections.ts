import type { MotionPresetId } from "./motion-presets"

export const SECTION_IDS = ["noir-glass", "editorial-anchor", "scroll-stage"] as const

export type SectionId = (typeof SECTION_IDS)[number]

export type HeroSectionMeta = {
  id: SectionId
  title: string
  mood: string
  composition: string
  skillPatterns: readonly string[]
  defaultPreset: MotionPresetId
  workflowStepId: string
}

export const HERO_SECTIONS: readonly HeroSectionMeta[] = [
  {
    id: "noir-glass",
    title: "Noir Glass Atelier",
    mood: "calm, expensive, nocturnal",
    composition: "Centred stack — badge → H1 → sub → CTAs (craft.md)",
    skillPatterns: [
      "craft.md: one idea per first screen, monochrome + media",
      "surfaces-and-buttons.md §1: liquid-glass nav pill",
      "type-and-text-motion.md §1: blur-rise + settle-zoom media",
    ],
    defaultPreset: "blur-rise",
    workflowStepId: "build",
  },
  {
    id: "editorial-anchor",
    title: "Editorial Meridian",
    mood: "editorial, warm, restrained",
    composition: "Bottom-anchored headline + ghost word depth (craft.md)",
    skillPatterns: [
      "craft.md: bottom-anchored layout, ghost word layering",
      "type-and-text-motion.md §2: in-mask line rise vocabulary",
      "surfaces-and-buttons.md: grain overlay 0.04–0.15 opacity",
    ],
    defaultPreset: "type-mask",
    workflowStepId: "make-it-theirs",
  },
  {
    id: "scroll-stage",
    title: "Runway Scroll Stage",
    mood: "cinematic, kinetic, confident",
    composition: "Pinned feel + below-fold reveals (scroll.md)",
    skillPatterns: [
      "scroll.md §1: data-reveal stagger with IO threshold 0.15",
      "scroll.md: passive rAF-throttled scroll updates",
      "craft.md: scroll reveals 0.6–0.9s, prefers-reduced-motion branch",
    ],
    defaultPreset: "scroll-reveal",
    workflowStepId: "look-once",
  },
] as const

export function getSection(id: SectionId): HeroSectionMeta {
  const section = HERO_SECTIONS.find((s) => s.id === id)
  if (!section) throw new Error(`Unknown section: ${id}`)
  return section
}

export function isSectionId(value: string): value is SectionId {
  return (SECTION_IDS as readonly string[]).includes(value)
}