import { ControlPanel } from "@/features/lab/ControlPanel"
import { Viewport } from "@/features/lab/Viewport"
import { useLivingMaterialsLab } from "@/features/lab/useLivingMaterialsLab"
import { useRef } from "react"

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const lab = useLivingMaterialsLab(canvasRef)

  return (
    <div className="mx-auto flex min-h-svh max-w-[1680px] flex-col gap-3 p-3 md:gap-4 md:p-4 lg:h-svh lg:max-h-svh lg:flex-row lg:overflow-hidden">
      <aside className="flex w-full flex-col gap-2 lg:max-h-full lg:max-w-md lg:shrink-0 lg:overflow-y-auto">
        <header className="space-y-1">
          <h1 className="text-lg font-semibold tracking-tight">Living Materials Lab</h1>
          <p className="text-muted-foreground text-xs">
            Raw WebGPU playground · vendored{" "}
            <a
              href="https://github.com/pradeepxkapoor/living-materials"
              className="text-primary underline underline-offset-2"
              rel="noopener noreferrer"
              target="_blank"
            >
              living-materials
            </a>{" "}
            @ <code className="text-[10px]">a3504fe</code>
          </p>
        </header>
        <ControlPanel lab={lab} />
      </aside>
      <main className="flex min-h-[360px] flex-1 flex-col lg:min-h-0">
        <Viewport status={lab.status} gpuProbe={lab.gpuProbe} canvasRef={canvasRef} />
      </main>
    </div>
  )
}