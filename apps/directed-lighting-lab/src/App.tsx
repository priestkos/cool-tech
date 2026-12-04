import { ControlPanel } from "@/features/lab/ControlPanel"
import { Viewport } from "@/features/lab/Viewport"
import { useLightingLab } from "@/features/lab/useLightingLab"
import { useEffect, useRef } from "react"

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const lab = useLightingLab(canvasRef)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "KeyB" && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName ?? "")) {
        lab.setKitEnabled(!lab.rigEnabled)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [lab.rigEnabled, lab.setKitEnabled])

  return (
    <div className="mx-auto flex min-h-svh max-w-[1680px] flex-col gap-3 p-3 md:gap-4 md:p-4 lg:h-svh lg:max-h-svh lg:flex-row lg:overflow-hidden">
      <aside className="flex w-full flex-col gap-2 lg:max-h-full lg:max-w-md lg:shrink-0 lg:overflow-y-auto">
        <header className="space-y-1">
          <h1 className="text-lg font-semibold tracking-tight">Directed Lighting Lab</h1>
          <p className="text-xs text-muted-foreground">
            Real <code className="text-[10px]">directed-lighting</code> kit ·{" "}
            <a
              href="https://github.com/directed-games/directed-lighting"
              className="text-primary underline underline-offset-2"
              rel="noopener noreferrer"
              target="_blank"
            >
              directed-games
            </a>{" "}
            · three.js r187 WebGPU
          </p>
        </header>
        <ControlPanel
          rigEnabled={lab.rigEnabled}
          onRigEnabled={lab.setKitEnabled}
          hour={lab.hour}
          onHour={lab.setTimeOfDay}
          themeId={lab.themeId}
          themeIds={lab.themeIds}
          onTheme={lab.applyTheme}
          lookJson={lab.lookJson}
          onCopyJson={lab.copyLookJson}
          onShareLink={lab.copyShareLink}
          volumetricsOn={lab.volumetricsOn}
          postStackOn={lab.postStackOn}
          onVolumetrics={lab.toggleVolumetrics}
          onPostStack={lab.togglePostStack}
          checkReport={lab.checkReport}
          onRefreshCheck={lab.refreshCheck}
        />
      </aside>
      <main className="flex min-h-[360px] flex-1 flex-col lg:min-h-0">
        <Viewport status={lab.status} canvasRef={canvasRef} />
      </main>
    </div>
  )
}