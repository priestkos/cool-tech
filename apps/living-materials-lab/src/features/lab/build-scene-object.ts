import type { FieldToggleId, FormOptionId, MaterialTypeId } from "@/lib/lab-catalog"
import { DEFAULT_PRESET_BY_TYPE, LOGO_SVG_PATH } from "@/lib/lab-catalog"
import { forms, fields } from "living-materials"

export type MaterialSpec = { type: MaterialTypeId; preset: string }

export function buildForm(formId: FormOptionId, word: string) {
  switch (formId) {
    case "text":
      return forms.text(word || "ALIVE", { size: 1.15, depth: 0.32, round: 0.04 })
    case "sphere":
      return forms.sphere({ radius: 1 })
    case "heart":
      return forms.heart({ puff: 0.12 })
    case "box":
      return forms.box({ size: 1.6, round: 0.08 })
    case "torus":
      return forms.torus({ radius: 0.9, tube: 0.32 })
    case "torusKnot":
      return forms.torusKnot({ radius: 0.8, tube: 0.26 })
    case "ring":
      return forms.ring({ radius: 1, width: 0.35, thickness: 0.12 })
    case "star":
      return forms.sdf("star", { size: 1.4, depth: 0.35 })
    case "flower":
      return forms.sdf("flower", { size: 1.5, depth: 0.3 })
    case "svgMark":
      return forms.svg(LOGO_SVG_PATH, { size: 1.8, depth: 0.28, puff: 0.02 })
    default:
      return forms.sphere()
  }
}

export function buildFieldList(enabled: ReadonlySet<FieldToggleId>) {
  const list: ReturnType<(typeof fields)["breathe"]>[] = []
  if (enabled.has("breathe")) list.push(fields.breathe())
  if (enabled.has("touch")) list.push(fields.touch())
  if (enabled.has("grow")) list.push(fields.grow({ progress: 0.85 }))
  if (enabled.has("wind")) list.push(fields.wind({ strength: 0.35 }))
  if (enabled.has("pulse")) list.push(fields.pulse({ period: 2.8, speed: 0.7 }))
  if (enabled.has("disperse")) list.push(fields.disperse({ progress: 0 }))
  if (enabled.has("gather")) list.push(fields.gather({ progress: 1 }))
  if (enabled.has("spin")) list.push(fields.spin({ speed: 0.4 }))
  return list
}

export function materialFromTypePreset(type: MaterialTypeId, preset: string): MaterialSpec {
  const fallback = DEFAULT_PRESET_BY_TYPE[type]
  const own = preset.trim() || fallback
  return { type, preset: own }
}