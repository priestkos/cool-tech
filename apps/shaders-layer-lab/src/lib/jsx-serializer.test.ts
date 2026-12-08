import { describe, expect, test } from "bun:test"
import { serializeStackToJsx } from "./jsx-serializer"
import type { StackLayer } from "./stack-model"

const sample: StackLayer[] = [
  {
    id: "a",
    shaderName: "LinearGradient",
    enabled: true,
    blendMode: "normal",
    opacity: 1,
    props: { colorA: "#111111", colorB: "#222222" },
  },
  {
    id: "b",
    shaderName: "Glass",
    enabled: false,
    blendMode: "screen",
    opacity: 0.5,
    props: { refraction: 1.1 },
  },
]

describe("jsx serializer", () => {
  test("uses generatePresetCode and omits disabled layers", () => {
    const jsx = serializeStackToJsx(sample)
    expect(jsx).toContain("LinearGradient")
    expect(jsx).toContain('colorA="#111111"')
    expect(jsx).not.toContain("Glass")
    expect(jsx).toContain("disableTelemetry")
  })

  test("empty and all-disabled stacks return the lab placeholder", () => {
    const disabled: StackLayer[] = sample.map((layer) => ({ ...layer, enabled: false }))
    const empty = serializeStackToJsx([])
    const none = serializeStackToJsx(disabled)
    expect(empty).toBe(none)
    expect(empty).toContain("Add layers in the lab")
    expect(empty).not.toContain("LinearGradient")
    expect(none).not.toContain("Glass")
  })
})