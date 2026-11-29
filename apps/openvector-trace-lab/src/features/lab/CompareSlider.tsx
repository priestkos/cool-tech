import { Slider } from "@/components/ui/slider"

type Props = {
  rasterUrl: string
  svgUrl: string
  position: number
  onPosition: (value: number) => void
}

export function CompareSlider({ rasterUrl, svgUrl, position, onPosition }: Props) {
  return (
    <section aria-label="PNG versus SVG compare" className="space-y-3">
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border bg-muted">
        <img
          src={svgUrl}
          alt="Traced SVG preview"
          className="absolute inset-0 size-full object-contain bg-white"
        />
        <img
          src={rasterUrl}
          alt="Source raster"
          className="absolute inset-0 size-full object-contain"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        />
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-primary shadow-sm"
          style={{ left: `${position}%` }}
        />
      </div>
      <Slider
        value={[position]}
        min={0}
        max={100}
        step={1}
        onValueChange={(v) => {
          const next = Array.isArray(v) ? v[0] : v
          onPosition(typeof next === "number" ? next : 50)
        }}
        aria-label="Compare wipe position"
      />
    </section>
  )
}