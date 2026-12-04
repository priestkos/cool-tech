import { frameIndexAtTime } from "@/lib/timeline"
import type { LabFixture } from "@/lib/fixture-loader"

export function InputTimeline({
  fixture,
  time,
  onScrub,
}: {
  fixture: LabFixture
  time: number
  onScrub: (t: number) => void
}) {
  const frame = frameIndexAtTime(time, fixture.fps)
  return (
    <section className="grid gap-2" aria-label="Input timeline scrubber">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-medium">Input timeline</span>
        <span className="text-muted-foreground">
          t={time.toFixed(2)}s · frame {frame}
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={fixture.durationSeconds}
        step={1 / fixture.fps}
        value={time}
        aria-label="Scrub replay time"
        onChange={(event) => onScrub(Number(event.target.value))}
        className="w-full"
      />
      <div className="flex flex-wrap gap-1">
        {fixture.inputs.map((sample) => (
          <button
            key={sample.t}
            type="button"
            className="rounded-md border border-border px-2 py-0.5 text-xs hover:border-primary"
            onClick={() => onScrub(sample.t)}
          >
            {sample.t.toFixed(1)}s · x={sample.axisX.toFixed(2)}
            {sample.jump ? " · jump" : ""}
          </button>
        ))}
      </div>
    </section>
  )
}