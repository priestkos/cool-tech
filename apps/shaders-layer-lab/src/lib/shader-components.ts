import type { ComponentType } from "react"
import * as ShaderReact from "shaders/react"

/** Map registry shader name → React component from the real package. */
export const SHADER_COMPONENT_MAP = Object.fromEntries(
  Object.entries(ShaderReact).filter(
    ([name, value]) =>
      typeof value === "function" &&
      name !== "Shader" &&
      name !== "CustomShader" &&
      /^[A-Z]/.test(name)
  )
) as Record<string, ComponentType<Record<string, unknown>>>

export function getShaderComponent(name: string): ComponentType<Record<string, unknown>> | undefined {
  return SHADER_COMPONENT_MAP[name]
}