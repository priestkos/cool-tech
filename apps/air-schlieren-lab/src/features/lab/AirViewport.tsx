import { Badge } from "@/components/ui/badge"
import type { LabMode } from "@/lib/air/engine"
import type { WebGpuState } from "./useAirLab"

type Props = {
  fieldRef: React.RefObject<HTMLCanvasElement | null>
  videoRef: React.RefObject<HTMLVideoElement | null>
  mode: LabMode
  webGpu: WebGpuState
  status: string
}

export function AirViewport({ fieldRef, videoRef, mode, webGpu, status }: Props) {
  const badge =
    mode === "mock"
      ? "Mock camera"
      : webGpu === "ready"
        ? "Live · WebGPU"
        : "Live (no WebGPU)"

  return (
    <section className="space-y-2" aria-label="Schlieren viewer">
      <div className="relative overflow-hidden rounded-lg border border-border bg-black shadow-lg">
        <canvas
          ref={fieldRef}
          data-testid="air-field"
          className="aspect-video w-full"
          aria-label="Schlieren field: brightness shows refractive index gradients"
        />
        <video ref={videoRef} className="hidden" playsInline muted />
        <Badge
          className="absolute top-2 left-2 border-orange-500/40 bg-orange-600/90 text-white"
          variant="secondary"
        >
          {badge}
        </Badge>
        {webGpu === "ready" && (
          <Badge className="absolute top-2 right-2 bg-emerald-700/90 text-white" variant="secondary">
            WebGPU active
          </Badge>
        )}
      </div>
      <p className="min-h-[2.5rem] text-sm text-muted-foreground" role="status" data-testid="air-status">
        {status}
      </p>
    </section>
  )
}