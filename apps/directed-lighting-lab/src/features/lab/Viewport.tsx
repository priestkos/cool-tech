import { Badge } from "@/components/ui/badge"
import type { LabStatus } from "@/features/lab/useLightingLab"

type Props = {
  status: LabStatus
  canvasRef: React.RefObject<HTMLCanvasElement | null>
}

export function Viewport({ status, canvasRef }: Props) {
  const adapterLabel =
    status.kind === "ready"
      ? "WebGPU active"
      : status.kind === "fallback"
        ? "WebGPU unavailable"
        : "WebGPU checking…"

  return (
    <div className="relative flex min-h-[320px] flex-1 flex-col overflow-hidden rounded-lg border border-border bg-black/40 lg:min-h-0">
      <div className="absolute left-2 top-2 z-10 flex flex-wrap gap-2">
        <Badge variant={status.kind === "ready" ? "default" : "secondary"}>{adapterLabel}</Badge>
        {status.kind === "ready" && (
          <Badge variant="outline" className="border-primary/40 text-primary">
            {status.backend}
          </Badge>
        )}
        {status.kind === "fallback" && <Badge variant="destructive">Fallback</Badge>}
      </div>

      {status.kind === "fallback" && (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
          <p className="max-w-md text-sm text-muted-foreground">{status.message}</p>
          <p className="max-w-lg text-xs text-muted-foreground">
            This lab needs WebGPU (Chrome or Edge). On Linux VMs you can try{" "}
            <code className="text-[11px]">--enable-unsafe-webgpu</code> or SwiftShader.
          </p>
        </div>
      )}

      <canvas
        ref={canvasRef}
        className="h-full w-full flex-1 touch-none"
        style={{ display: status.kind === "fallback" ? "none" : "block" }}
        aria-label="Directed lighting WebGPU viewport"
      />

      {status.kind === "loading" && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/60 text-sm text-muted-foreground">
          Initializing WebGPU…
        </div>
      )}
    </div>
  )
}