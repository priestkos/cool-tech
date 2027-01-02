import { AirViewport } from "@/features/lab/AirViewport"
import { ControlPanel } from "@/features/lab/ControlPanel"
import { HowSchlierenPanel } from "@/features/lab/HowSchlierenPanel"
import { useAirLab } from "@/features/lab/useAirLab"

export default function App() {
  const lab = useAirLab()

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b border-border/60 px-4 py-4 md:px-8">
        <h1 className="text-xl font-semibold tracking-tight">Air Schlieren Lab</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          See air move with WebGPU schlieren imaging from{" "}
          <a
            href="https://air.sudolabs.nz"
            className="text-primary underline underline-offset-2"
            rel="noopener noreferrer"
            target="_blank"
          >
            Air
          </a>
          : mock heat plume by default, optional live webcam.
        </p>
      </header>
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:grid-cols-[1fr_320px] md:px-8">
        <AirViewport
          fieldRef={lab.fieldRef}
          videoRef={lab.videoRef}
          mode={lab.mode}
          webGpu={lab.webGpu}
          status={lab.status}
        />
        <aside className="space-y-4">
          <ControlPanel
            mode={lab.mode}
            webGpu={lab.webGpu}
            paused={lab.paused}
            gain={lab.gain}
            dotScale={lab.dotScale}
            colorMap={lab.colorMap}
            onGain={lab.setGain}
            onDotScale={lab.setDotScale}
            onColorMap={lab.setColorMap}
            onMock={lab.enterMock}
            onCamera={lab.startCamera}
            onCalibrate={lab.calibrateStillAir}
            onPause={lab.togglePause}
            onSnapshot={lab.exportSnapshot}
          />
          <HowSchlierenPanel />
        </aside>
      </main>
    </div>
  )
}