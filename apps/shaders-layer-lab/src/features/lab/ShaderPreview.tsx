import { Shader } from "shaders/react"
import type { StackLayer } from "@/lib/stack-model"
import { getShaderComponent } from "@/lib/shader-components"

type ShaderPreviewProps = {
  layers: StackLayer[]
}

export function ShaderPreview({ layers }: ShaderPreviewProps) {
  const visible = layers.filter((l) => l.enabled)

  return (
    <div className="relative min-h-[280px] flex-1 overflow-hidden rounded-xl border border-border bg-zinc-950 shadow-inner lg:min-h-0">
      {visible.length === 0 ? (
        <div className="flex h-full min-h-[280px] items-center justify-center p-6 text-center text-sm text-muted-foreground">
          Add or enable at least one layer to render the stack.
        </div>
      ) : (
        <Shader
          className="absolute inset-0 h-full w-full"
          disableTelemetry
          colorSpace="srgb"
        >
          {visible.map((layer) => {
            const Component = getShaderComponent(layer.shaderName)
            if (!Component) {
              return null
            }
            return (
              <Component
                key={layer.id}
                id={layer.id}
                blendMode={layer.blendMode}
                opacity={layer.opacity}
                {...layer.props}
              />
            )
          })}
        </Shader>
      )}
    </div>
  )
}