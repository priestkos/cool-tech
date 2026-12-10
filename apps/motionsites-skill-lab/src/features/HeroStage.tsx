import type { MotionPresetId } from "@/lib/motion-presets"
import type { SectionId } from "@/lib/sections"
import { EditorialAnchorHero } from "./heroes/EditorialAnchorHero"
import { NoirGlassHero } from "./heroes/NoirGlassHero"
import { ScrollStageHero } from "./heroes/ScrollStageHero"

type Props = {
  sectionId: SectionId
  preset: MotionPresetId
  reduceMotion: boolean
}

export function HeroStage({ sectionId, preset, reduceMotion }: Props) {
  switch (sectionId) {
    case "noir-glass":
      return <NoirGlassHero preset={preset} reduceMotion={reduceMotion} />
    case "editorial-anchor":
      return <EditorialAnchorHero preset={preset} reduceMotion={reduceMotion} />
    case "scroll-stage":
      return <ScrollStageHero preset={preset} reduceMotion={reduceMotion} />
    default: {
      const _exhaustive: never = sectionId
      return _exhaustive
    }
  }
}