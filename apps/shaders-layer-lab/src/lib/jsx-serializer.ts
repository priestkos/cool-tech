import { generatePresetCode } from "shaders/react/codegen"
import type { StackLayer } from "./stack-model"

export function layersToPresetComponents(layers: StackLayer[]) {
  return layers
    .filter((l) => l.enabled)
    .map((layer) => ({
      type: layer.shaderName,
      id: layer.id,
      props: {
        ...layer.props,
        blendMode: layer.blendMode,
        opacity: layer.opacity,
      },
    }))
}

export function serializeStackToJsx(layers: StackLayer[]): string {
  if (layers.filter((l) => l.enabled).length === 0) {
    return `import { Shader } from 'shaders/react'

export default function ShaderEffect() {
  return (
    <Shader className="w-full h-64" disableTelemetry>
      {/* Add layers in the lab */}
    </Shader>
  )
}
`
  }
  return generatePresetCode({ components: layersToPresetComponents(layers) }).replace(
    "<Shader>",
    '<Shader className="w-full h-64" disableTelemetry>'
  )
}