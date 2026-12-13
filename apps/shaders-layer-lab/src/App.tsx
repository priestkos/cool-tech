import { Code2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CopyJsxDialog } from "@/features/lab/CopyJsxDialog"
import { LayerStackPanel } from "@/features/lab/LayerStackPanel"
import { PresetGallery } from "@/features/lab/PresetGallery"
import { PropPanel } from "@/features/lab/PropPanel"
import { ShaderPreview } from "@/features/lab/ShaderPreview"
import { useLayerLab } from "@/features/lab/useLayerLab"
import { WebGpuBadge } from "@/features/lab/WebGpuBadge"

export default function App() {
  const lab = useLayerLab()

  return (
    <div className="mx-auto flex min-h-svh max-w-[1680px] flex-col gap-3 p-3 md:gap-4 md:p-4 lg:h-svh lg:max-h-svh lg:flex-row lg:overflow-hidden">
      <aside className="flex w-full flex-col gap-2 lg:max-h-full lg:w-[420px] lg:shrink-0 lg:overflow-y-auto">
        <header className="space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <h1 className="text-lg font-semibold tracking-tight">Shaders Layer Lab</h1>
              <p className="text-xs text-muted-foreground">
                Real <code className="text-[10px]">shaders@5.0.1</code> ·{" "}
                <a
                  href="https://github.com/shader-effects-inc/shaders"
                  className="text-primary underline underline-offset-2"
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  shader-effects-inc/shaders
                </a>
              </p>
            </div>
            <WebGpuBadge />
          </div>
        </header>
        <PresetGallery presets={lab.presets} onPreset={lab.onPreset} />
        <LayerStackPanel
          layers={lab.stack.layers}
          selectedLayerId={lab.stack.selectedLayerId}
          onSelect={lab.onSelect}
          onAdd={lab.onAddShader}
          onRemove={lab.onRemove}
          onMoveUp={lab.onMoveUp}
          onMoveDown={lab.onMoveDown}
          onToggle={lab.onToggle}
          onBlend={lab.onBlend}
          onOpacity={lab.onOpacity}
        />
        <PropPanel layer={lab.selectedLayer} onProp={lab.onProp} />
        <Button type="button" className="gap-2" onClick={() => lab.setJsxOpen(true)}>
          <Code2 className="size-4" />
          Copy the JSX
        </Button>
      </aside>
      <main className="flex min-h-[360px] flex-1 flex-col gap-2 lg:min-h-0">
        <ShaderPreview layers={lab.stack.layers} />
        <p className="text-[10px] text-muted-foreground">
          Stack order: first layer is the bottom; last is on top. Package pin{" "}
          <code>shaders@5.0.1</code> · MIT · WebGPU-only renderer.
        </p>
      </main>
      <CopyJsxDialog open={lab.jsxOpen} onOpenChange={lab.setJsxOpen} jsx={lab.jsxSnippet} />
    </div>
  )
}