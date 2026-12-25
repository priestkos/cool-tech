import { AboutPanel } from "@/features/lab/AboutPanel"
import { ControlPanel } from "@/features/lab/ControlPanel"
import { EngineFrame } from "@/features/lab/EngineFrame"
import { useExcaliflowFrame } from "@/features/lab/useExcaliflowFrame"

export default function App() {
  const api = useExcaliflowFrame()

  return (
    <div className="mx-auto flex min-h-svh max-w-[1520px] flex-col gap-3 p-3 md:gap-4 md:p-4">
      <header className="space-y-1">
        <h1 className="text-lg font-semibold tracking-tight md:text-xl">ExcaliFlow Flow Lab</h1>
        <p className="max-w-3xl text-xs text-muted-foreground">
          Offline shell around the real ExcaliFlow studio (awesome-llm-apps{" "}
          <code className="text-[10px]">25204d2c</code>) · flow modes · multi-canvas tabs · Ghost Tab AI · PNG/WebM export ·
          zero runtime font CDN.
        </p>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row lg:items-stretch">
        <aside className="w-full shrink-0 lg:max-w-xs">
          <ControlPanel api={api} />
        </aside>
        <main className="flex min-h-[360px] min-w-0 flex-1 flex-col">
          <EngineFrame frameRef={api.frameRef} engineSrc={api.engineSrc} ready={api.ready} />
        </main>
      </div>

      <footer className="pb-6">
        <AboutPanel />
      </footer>
    </div>
  )
}