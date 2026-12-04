import { useEffect, useRef, useState } from "react"
import { SyncedComparison } from "@upstream/frontend/src/components/SyncedComparison"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { FidelityPanel } from "@/features/lab/FidelityPanel"
import { InputTimeline } from "@/features/lab/InputTimeline"
import { NotesSection } from "@/features/lab/NotesSection"
import { PipelineStages } from "@/features/lab/PipelineStages"
import { RecreationCanvas } from "@/features/lab/RecreationCanvas"
import { loadLabFixture, type LabFixture } from "@/lib/fixture-loader"
import { clampTime, fidelityAtTime } from "@/lib/timeline"

function useSyncedVideos(time: number, fixture: LabFixture | null) {
  const referenceRef = useRef<HTMLVideoElement | null>(null)
  const candidateRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    if (!fixture) return
    const refs = document.querySelectorAll<HTMLVideoElement>(".judge-comparison video")
    referenceRef.current = refs[0] ?? null
    candidateRef.current = refs[1] ?? null
    for (const video of [referenceRef.current, candidateRef.current]) {
      if (!video) continue
      const target = clampTime(time + (video === candidateRef.current ? fixture.candidateOffset : 0), fixture.durationSeconds)
      if (Math.abs(video.currentTime - target) > 0.02) {
        video.pause()
        video.currentTime = target
      }
    }
  }, [time, fixture])

  return null
}

export default function App() {
  const [fixture, setFixture] = useState<LabFixture | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [time, setTime] = useState(0)

  useEffect(() => {
    loadLabFixture()
      .then(setFixture)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
  }, [])

  useSyncedVideos(time, fixture)

  if (error) {
    return (
      <main className="mx-auto max-w-5xl p-6">
        <p role="alert">Failed to load fixture: {error}</p>
      </main>
    )
  }

  if (!fixture) {
    return (
      <main className="mx-auto max-w-5xl p-6">
        <p>Loading synthetic fixture…</p>
      </main>
    )
  }

  const fidelity = fidelityAtTime(fixture.samples, time)

  return (
    <main className="mx-auto grid max-w-6xl gap-6 p-4 md:p-6">
      <header className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Recreate-AAA Replay Lab</h1>
          <Badge variant="secondary">static client-only</Badge>
          <Badge variant="outline">upstream e3387c3</Badge>
        </div>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Real Recreate-AAA comparison UI on an original fixture: side-by-side replay, shared input scrubber, per-frame fidelity from upstream metrics, and mocked capture/build/compare stages.
        </p>
      </header>

      <section className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="grid gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium">Original vs recreation</h2>
            <span className="text-xs text-muted-foreground">{fixture.title}</span>
          </div>
          <div className="judge-comparison">
            <SyncedComparison
              referenceUrl={fixture.referenceVideo}
              candidateUrl={fixture.candidateVideo}
              empty={<p className="text-sm text-muted-foreground">No candidate replay</p>}
            />
          </div>
        </div>

        <div className="grid gap-4">
          <InputTimeline fixture={fixture} time={time} onScrub={setTime} />
          <div className="grid gap-2">
            <h3 className="text-sm font-medium">Three.js recreation (same inputs)</h3>
            <RecreationCanvas fixture={fixture} time={time} />
          </div>
          <FidelityPanel sample={fidelity} time={time} />
        </div>
      </section>

      <Separator />

      <PipelineStages stages={fixture.pipeline} />
      <NotesSection />
    </main>
  )
}