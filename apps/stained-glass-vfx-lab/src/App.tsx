import { ControlPanel } from "@/features/lab/ControlPanel"
import { useStainedGlassLab } from "@/features/lab/useStainedGlassLab"
import { VfxFrame } from "@/features/lab/VfxFrame"

export default function App() {
  const lab = useStainedGlassLab()

  return (
    <div className="mx-auto flex min-h-svh max-w-[1680px] flex-col gap-3 p-3 md:gap-4 md:p-4 lg:h-svh lg:max-h-svh lg:flex-row lg:overflow-hidden">
      <aside className="flex w-full flex-col gap-2 lg:max-h-full lg:max-w-sm lg:shrink-0 lg:overflow-y-auto xl:max-w-md">
        <header className="space-y-1">
          <h1 className="text-lg font-semibold tracking-tight">Stained Glass VFX Lab</h1>
          <p className="text-xs text-muted-foreground">
            Real{" "}
            <a
              className="text-primary underline underline-offset-2"
              href="https://github.com/iamtechartist/stained-glass-game-vfx"
              rel="noopener noreferrer"
              target="_blank"
            >
              stained-glass-game-vfx
            </a>{" "}
            @ <code className="text-[10px]">594dfa8</code> · three.js WebGPU + WebGL2
          </p>
        </header>
        <ControlPanel
          backend={lab.backend}
          webGpuAvailable={lab.webGpuAvailable}
          forceWebgl={lab.forceWebgl}
          onForceWebgl={lab.setForceWebgl}
          effects={lab.effects}
          onToggleEffect={lab.flipEffect}
          muted={lab.muted}
          onToggleMute={lab.toggleMute}
        />
      </aside>
      <main className="flex min-h-[280px] flex-1 flex-col sm:min-h-[360px] lg:min-h-0">
        <VfxFrame iframeRef={lab.iframeRef} src={lab.iframeSrc} onLoad={lab.onIframeLoad} />
      </main>
    </div>
  )
}