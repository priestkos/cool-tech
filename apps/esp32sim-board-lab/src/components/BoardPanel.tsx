import { useEffect, useRef } from "react"
import type { RingLed } from "@/emulator/types"

type Props = {
  board: string | null
  lcd: ImageData | null
  lcdSize: { w: number; h: number } | null
  ringLeds: RingLed[]
  panelLabel: string
  onTouch: (x: number, y: number, down: boolean) => void
  onBootButton: (pin: number, down: boolean) => void
}

function ledStyle(rgb: RingLed | undefined) {
  if (!rgb) return { background: "#222", boxShadow: "none" }
  const [r, g, b] = rgb
  const m = Math.max(r, g, b)
  if (m === 0) return { background: "#222", boxShadow: "none" }
  const k = 255 / m
  const glow = Math.min(1, 0.35 + m / 255)
  return {
    background: `rgb(${r * k | 0},${g * k | 0},${b * k | 0})`,
    boxShadow: `0 0 ${6 + 10 * glow}px rgba(${r * k | 0},${g * k | 0},${b * k | 0},${glow.toFixed(2)})`,
  }
}

export function BoardPanel({
  board,
  lcd,
  lcdSize,
  ringLeds,
  panelLabel,
  onTouch,
  onBootButton,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const c = canvasRef.current
    if (!c || !lcd || !lcdSize) return
    c.width = lcdSize.w
    c.height = lcdSize.h
    const ctx = c.getContext("2d")
    if (!ctx) return
    ctx.putImageData(lcd, 0, 0)
  }, [lcd, lcdSize])

  const showLcd = board === "waveshare-c6-lcd147" || lcd != null
  const ws2812 = ringLeds.length === 1 ? ringLeds[0] : ringLeds[ringLeds.length - 1]

  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-zinc-200">Virtual board</h2>
        <span className="text-xs text-zinc-500">{board ?? "waiting for firmware"}</span>
      </div>
      <p className="mb-4 text-xs text-zinc-500">{panelLabel}</p>
      <div className="flex flex-col items-center gap-4">
        {showLcd ? (
          <canvas
            ref={canvasRef}
            className="max-h-[420px] max-w-full rounded-lg border border-zinc-700 bg-black image-rendering-pixelated"
            style={{ imageRendering: "pixelated" }}
            onPointerDown={(e) => {
              const rect = e.currentTarget.getBoundingClientRect()
              const x = ((e.clientX - rect.left) / rect.width) * (lcdSize?.w ?? rect.width)
              const y = ((e.clientY - rect.top) / rect.height) * (lcdSize?.h ?? rect.height)
              onTouch(x, y, true)
            }}
            onPointerUp={(e) => {
              const rect = e.currentTarget.getBoundingClientRect()
              const x = ((e.clientX - rect.left) / rect.width) * (lcdSize?.w ?? rect.width)
              const y = ((e.clientY - rect.top) / rect.height) * (lcdSize?.h ?? rect.height)
              onTouch(x, y, false)
            }}
            onPointerLeave={() => onTouch(0, 0, false)}
          />
        ) : (
          <div className="flex h-48 w-full max-w-md items-center justify-center rounded-lg border border-dashed border-zinc-700 text-sm text-zinc-500">
            Console-only firmware (no panel framebuffer yet)
          </div>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span
              className="inline-block h-5 w-5 rounded-full border-2 border-zinc-600"
              style={ledStyle(ws2812)}
              title="WS2812 / user LED from emulator"
            />
            Status LED
          </div>
          {board === "waveshare-c6-lcd147" && (
            <button
              type="button"
              className="rounded-lg border border-zinc-600 bg-zinc-800 px-3 py-2 text-xs font-semibold active:translate-y-px"
              onPointerDown={() => onBootButton(9, true)}
              onPointerUp={() => onBootButton(9, false)}
              onPointerLeave={() => onBootButton(9, false)}
            >
              BOOT (GPIO 9)
            </button>
          )}
        </div>
      </div>
    </section>
  )
}