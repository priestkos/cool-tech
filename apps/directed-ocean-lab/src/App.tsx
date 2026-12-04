import { ControlPanel } from "@/features/lab/ControlPanel"
import { OceanFrame } from "@/features/lab/OceanFrame"
import { useOceanLab } from "@/features/lab/useOceanLab"
export default function App() {
  const lab = useOceanLab()

  return (
    <div className="mx-auto flex min-h-svh max-w-[1680px] flex-col gap-3 p-3 md:gap-4 md:p-4 lg:h-svh lg:max-h-svh lg:flex-row lg:overflow-hidden">
      <aside className="flex w-full flex-col gap-2 lg:max-h-full lg:max-w-md lg:shrink-0 lg:overflow-y-auto">
        <header className="space-y-1">
          <h1 className="text-lg font-semibold tracking-tight">Directed Ocean Lab</h1>
          <p className="text-xs text-muted-foreground">
            Real <code className="text-[10px]">directed-ocean</code> ·{" "}
            <a
              href="https://github.com/directed-games/directed-ocean"
              className="text-primary underline underline-offset-2"
              rel="noopener noreferrer"
              target="_blank"
            >
              directed-games
            </a>{" "}
            · WebGPU + WebGL2
          </p>
        </header>
        <ControlPanel
          backend={lab.backend}
          hostCaps={lab.hostCaps}
          seaPresets={lab.seaPresets}
          activePresetId={lab.activePresetId}
          onSeaPreset={lab.applyPreset}
          viewPresets={lab.viewPresets}
          onViewPreset={lab.loadView}
        />
      </aside>
      <main className="flex min-h-[360px] flex-1 flex-col lg:min-h-0">
        <OceanFrame iframeRef={lab.iframeRef} src={lab.iframeSrc} onLoad={lab.onIframeLoad} />
      </main>
    </div>
  )
}