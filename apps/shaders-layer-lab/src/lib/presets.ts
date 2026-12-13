import type { StackLayer } from "./stack-model"
import { createLayerId, defaultPropsForShader } from "./stack-model"

export type LayerPreset = {
  id: string
  title: string
  description: string
  layers: StackLayer[]
}

function layer(shaderName: string, overrides: Partial<StackLayer> = {}): StackLayer {
  return {
    id: createLayerId(),
    shaderName,
    enabled: true,
    blendMode: "normal",
    opacity: 1,
    props: defaultPropsForShader(shaderName),
    ...overrides,
  }
}

export const LAYER_PRESETS: LayerPreset[] = [
  {
    id: "aurora-gradient",
    title: "Aurora gradient",
    description: "Multi-stop linear gradient with flowing aurora overlay",
    layers: [
      layer("LinearGradient", {
        props: {
          ...defaultPropsForShader("LinearGradient"),
          colorA: "#0f172a",
          colorB: "#7c3aed",
          angle: 45,
        },
      }),
      layer("Aurora", {
        blendMode: "screen",
        opacity: 0.85,
        props: {
          ...defaultPropsForShader("Aurora"),
          colorA: "#22d3ee",
          colorB: "#a855f7",
        },
      }),
    ],
  },
  {
    id: "glass-swirl",
    title: "Glass & swirl",
    description: "Solid base with lens-style glass and subtle swirl distortion",
    layers: [
      layer("RadialGradient", {
        props: {
          ...defaultPropsForShader("RadialGradient"),
          colorA: "#1e293b",
          colorB: "#0ea5e9",
        },
      }),
      layer("Swirl", {
        blendMode: "overlay",
        opacity: 0.35,
        props: {
          ...defaultPropsForShader("Swirl"),
          blend: 0.55,
          detail: 0.65,
        },
      }),
      layer("Glass", {
        blendMode: "normal",
        opacity: 0.92,
        props: {
          ...defaultPropsForShader("Glass"),
          refraction: 1.15,
          center: { x: 0.5, y: 0.45 },
          scale: 0.85,
        },
      }),
    ],
  },
  {
    id: "cursor-trail",
    title: "Cursor trail",
    description: "Gradient field with interactive cursor trail (move mouse over canvas)",
    layers: [
      layer("MeshGradient", {
        props: {
          ...defaultPropsForShader("MeshGradient"),
        },
      }),
      layer("CursorTrail", {
        blendMode: "screen",
        opacity: 1,
        props: {
          ...defaultPropsForShader("CursorTrail"),
          colorA: "#00aaff",
          colorB: "#ff00aa",
          length: 0.8,
        },
      }),
    ],
  },
]