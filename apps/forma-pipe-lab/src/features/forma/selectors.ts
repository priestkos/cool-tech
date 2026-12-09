/** Semantic face / edge selectors from forma-3d grammar/forma_pipe.gbnf */
export const FACE_SELECTORS = [
  "top",
  "bottom",
  "sides",
  "top_rim",
  "bottom_rim",
  "outer_rim",
  "vertical",
  "horizontal",
  "sharp",
  "all",
] as const

export type FaceSelector = (typeof FACE_SELECTORS)[number]

export function isFaceSelector(value: string): value is FaceSelector {
  return (FACE_SELECTORS as readonly string[]).includes(value)
}