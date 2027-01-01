import type { RefObject } from "react"

type Props = {
  canvasRef: RefObject<HTMLCanvasElement | null>
  compareSplit: number
  status: "loading" | "ready" | "error"
  errorMessage: string | null
}

export function CloudViewport({ canvasRef, compareSplit, status, errorMessage }: Props) {
  const showWipe = compareSplit > 0.02 && compareSplit < 0.98

  return (
    <div
      className="relative min-h-[320px] flex-1 overflow-hidden rounded-xl border bg-black shadow-sm lg:min-h-0"
      data-testid="cloud-viewport"
    >
      <canvas
        ref={canvasRef}
        aria-label="Neural Clouds volumetric flight renderer"
        className="absolute inset-0 h-full w-full touch-none"
        data-testid="cloud-canvas"
      />
      {showWipe ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-white/90 shadow-[0_0_12px_rgba(255,255,255,0.55)]"
          style={{ left: `${compareSplit * 100}%` }}
          data-testid="compare-wipe"
        />
      ) : null}
      {status === "loading" ? (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-sm text-white/90">
          Loading volumes and shaders…
        </div>
      ) : null}
      {status === "error" ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/80 px-6 text-center text-sm text-white">
          <p className="font-medium">WebGL flight unavailable</p>
          <p className="max-w-md text-white/75">{errorMessage}</p>
        </div>
      ) : null}
    </div>
  )
}