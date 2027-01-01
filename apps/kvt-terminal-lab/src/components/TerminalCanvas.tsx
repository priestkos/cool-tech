import { useEffect, useRef } from "react"
import type { Terminal } from "@kovalang/kvt-headless"
import { paintTerminalBuffer, renderMetrics } from "@/lib/buffer-render"

type Props = {
  terminal: Terminal | null
  revision: number
  showCursor?: boolean
  className?: string
}

export function TerminalCanvas({ terminal, revision, showCursor = true, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !terminal) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    const { width, height } = renderMetrics(terminal.cols, terminal.rows)
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    paintTerminalBuffer(ctx, terminal, { showCursor })
  }, [terminal, revision, showCursor])

  const metrics = terminal ? renderMetrics(terminal.cols, terminal.rows) : { width: 720, height: 360 }
  return (
    <canvas
      ref={canvasRef}
      width={metrics.width}
      height={metrics.height}
      className={className ?? "block max-w-full rounded-md border border-zinc-800 bg-[#0c0d10]"}
      role="img"
      aria-label={terminal ? "Terminal screen buffer" : "Terminal preview loading"}
    />
  )
}