/** UI-facing option lists (upstream types verified at runtime via living-materials). */

export const FORM_OPTIONS = [
  { id: "text", label: "Word (text)" },
  { id: "sphere", label: "Sphere" },
  { id: "heart", label: "Heart" },
  { id: "box", label: "Box" },
  { id: "torus", label: "Torus" },
  { id: "torusKnot", label: "Torus knot" },
  { id: "ring", label: "Ring" },
  { id: "star", label: "Star (SDF)" },
  { id: "flower", label: "Flower (SDF)" },
  { id: "svgMark", label: "Logo (SVG path)" },
] as const

export type FormOptionId = (typeof FORM_OPTIONS)[number]["id"]

export const MATERIAL_TYPES = [
  "scales",
  "solid",
  "crystal",
  "liquid",
  "strands",
  "feathers",
  "wings",
  "gem",
] as const

export type MaterialTypeId = (typeof MATERIAL_TYPES)[number]

/** Default preset per material when user picks a type. */
export const DEFAULT_PRESET_BY_TYPE: Record<MaterialTypeId, string> = {
  scales: "jade",
  solid: "marble",
  crystal: "amethyst",
  liquid: "citrus",
  strands: "anemone",
  feathers: "peacock",
  wings: "morpho",
  gem: "ruby",
}

export const ENVIRONMENT_OPTIONS = [
  "studio",
  "dusk",
  "dawn",
  "noon",
  "night",
  "ember",
  "lagoon",
  "orchard",
] as const

export type EnvironmentId = (typeof ENVIRONMENT_OPTIONS)[number]

export const FIELD_TOGGLES = [
  { id: "breathe", label: "Breathe" },
  { id: "touch", label: "Touch (pointer)" },
  { id: "grow", label: "Grow" },
  { id: "wind", label: "Wind" },
  { id: "pulse", label: "Pulse" },
  { id: "disperse", label: "Disperse" },
  { id: "gather", label: "Gather" },
  { id: "spin", label: "Spin" },
] as const

export type FieldToggleId = (typeof FIELD_TOGGLES)[number]["id"]

export const DEFAULT_WORD = "ALIVE"

/** Horse GLB is bundled only as a data-free skip in this lab; logo uses inline SVG. */
export const LOGO_SVG_PATH =
  "M3 -4 C22 -58 76 -98 132 -92 C140 -50 118 -10 74 6 C96 18 104 48 86 70 C74 84 60 82 54 92 C52 104 50 118 42 124 C36 114 38 98 30 86 C14 64 4 32 3 -4 Z"