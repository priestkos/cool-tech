import type { BlendMode } from "shaders/core"

export const BLEND_MODE_OPTIONS: { label: string; value: BlendMode }[] = [
  { label: "Normal", value: "normal" },
  { label: "Multiply", value: "multiply" },
  { label: "Screen", value: "screen" },
  { label: "Overlay", value: "overlay" },
  { label: "Soft light", value: "softLight" },
  { label: "Hard light", value: "hardLight" },
  { label: "Color dodge", value: "colorDodge" },
  { label: "Color burn", value: "colorBurn" },
  { label: "Difference", value: "difference" },
  { label: "Exclusion", value: "exclusion" },
  { label: "Hue", value: "hue" },
  { label: "Saturation", value: "saturation" },
  { label: "Color", value: "color" },
  { label: "Luminosity", value: "luminosity" },
]