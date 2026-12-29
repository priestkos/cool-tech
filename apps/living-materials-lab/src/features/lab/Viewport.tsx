import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import type { LabStatus } from "@/features/lab/useLivingMaterialsLab"
import type { GpuCapability } from "@/lib/webgpu-capability"

function overlayCopy(status: Extract<LabStatus, { kind: "webgpu-unavailable" | "error" }>) {
  if (status.kind === "webgpu-unavailable") {
    return {
      title: "WebGPU not available",
      hint: "Try Chrome or Edge with WebGPU enabled. The control panel stays usable so you can explore presets offline.",
    }
  }
  return {
    title: "Could not build scene",
    hint: "Check the form, material preset, and word input. WebGPU may still be working.",
  }
}

export function Viewport({
  status,
  gpuProbe,
  canvasRef,
}: {
  status: LabStatus
  gpuProbe: GpuCapability
  canvasRef: React.RefObject<HTMLCanvasElement | null>
}) {
  const showOverlay = status.kind === "webgpu-unavailable" || status.kind === "error"
  const overlay = showOverlay ? overlayCopy(status) : null

  return (
    <Card className="relative flex min-h-[360px] flex-1 flex-col overflow-hidden p-0 lg:min-h-0">
      <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-wrap gap-2" aria-live="polite">
        <Badge variant={gpuProbe.ready ? "default" : "destructive"}>
          {gpuProbe.ready ? "WebGPU" : gpuProbe.label}
        </Badge>
        {status.kind === "loading" ? (
          <Badge variant="secondary">{status.detail}</Badge>
        ) : null}
        {status.kind === "ready" ? <Badge variant="secondary">Rendering</Badge> : null}
        {status.kind === "error" ? <Badge variant="destructive">Build error</Badge> : null}
      </div>
      <div className="bg-muted/30 relative flex min-h-[360px] flex-1 items-stretch justify-center lg:min-h-0">
        <canvas
          ref={canvasRef}
          className="block h-full max-h-[min(78vh,900px)] w-full max-w-full touch-none"
          aria-label="Living Materials WebGPU viewport"
        />
        {showOverlay && overlay ? (
          <div
            className="absolute inset-0 grid place-items-center bg-gradient-to-b from-slate-800/90 to-slate-950 p-6 text-center"
            role="status"
          >
            <div className="max-w-md space-y-2">
              <p className="text-lg font-medium">{overlay.title}</p>
              <p className="text-muted-foreground text-sm">{status.message}</p>
              <p className="text-muted-foreground text-xs">{overlay.hint}</p>
            </div>
          </div>
        ) : null}
      </div>
    </Card>
  )
}