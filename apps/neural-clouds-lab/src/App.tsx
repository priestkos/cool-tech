import { CloudViewport } from "@/features/lab/CloudViewport"
import { ControlPanel } from "@/features/lab/ControlPanel"
import { HowItWorksPanel } from "@/features/lab/HowItWorksPanel"
import { useNeuralCloudsLab } from "@/features/lab/useNeuralCloudsLab"

export default function App() {
  const lab = useNeuralCloudsLab()

  return (
    <div className="mx-auto flex min-h-svh max-w-[1720px] flex-col gap-3 p-3 md:gap-4 md:p-4 lg:h-svh lg:max-h-svh lg:flex-row lg:overflow-hidden">
      <aside className="flex w-full flex-col gap-3 lg:max-h-full lg:w-[380px] lg:shrink-0 lg:overflow-y-auto">
        <header className="space-y-1">
          <h1 className="text-lg font-semibold tracking-tight">Neural Clouds Lab</h1>
          <p className="text-xs text-muted-foreground">
            WebGL&nbsp;2 volumetric flight ·{" "}
            <a
              href="https://github.com/kylemcdonald/neural-clouds"
              className="text-primary underline underline-offset-2"
              rel="noopener noreferrer"
              target="_blank"
            >
              neural-clouds
            </a>{" "}
            · MIT
          </p>
        </header>
        <ControlPanel
          telemetry={lab.telemetry}
          formatClock={lab.formatClock}
          duration={lab.duration}
          shots={lab.shots}
          sunPresets={lab.sunPresets}
          togglePlay={lab.togglePlay}
          setLoop={lab.setLoop}
          onScrubStart={lab.onScrubStart}
          onScrub={lab.onScrub}
          onScrubEnd={lab.onScrubEnd}
          setLightingMode={lab.setLightingMode}
          setCompareSplit={lab.setCompareSplit}
          applySunPreset={lab.applySunPreset}
          replayFromStart={lab.replayFromStart}
        />
        <HowItWorksPanel />
      </aside>
      <main className="flex min-h-[360px] flex-1 flex-col lg:min-h-0">
        <CloudViewport
          canvasRef={lab.canvasRef}
          compareSplit={lab.telemetry.compareSplit}
          status={lab.telemetry.status}
          errorMessage={lab.telemetry.errorMessage}
        />
      </main>
    </div>
  )
}