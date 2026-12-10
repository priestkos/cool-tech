import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { HeroStage } from "@/features/HeroStage"
import { WorkflowPanel } from "@/features/WorkflowPanel"
import {
  MOTION_PRESETS,
  type MotionPresetId,
} from "@/lib/motion-presets"
import {
  HERO_SECTIONS,
  getSection,
  type SectionId,
} from "@/lib/sections"
import { useMotionPolicy } from "@/lib/useMotionPolicy"

export default function App() {
  const [sectionId, setSectionId] = useState<SectionId>("noir-glass")
  const section = getSection(sectionId)
  const [preset, setPreset] = useState<MotionPresetId>(section.defaultPreset)
  const [userForceReduced, setUserForceReduced] = useState(false)
  const { reduceMotion } = useMotionPolicy(userForceReduced)

  const presetButtons = useMemo(() => MOTION_PRESETS, [])

  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="border-b border-border/60 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[90rem] flex-col gap-4 px-4 py-4 md:flex-row md:items-center md:justify-between md:px-6">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
              cool-tech demo
            </p>
            <h1 className="text-lg font-medium tracking-tight">MotionSites Skill Lab</h1>
            <p className="text-sm text-muted-foreground">
              MIT skill techniques v2.0.0 — no example prompts or media shelf.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <Switch
                id="reduced-motion"
                checked={userForceReduced}
                onCheckedChange={setUserForceReduced}
              />
              <Label htmlFor="reduced-motion" className="text-sm">
                Force reduced motion
              </Label>
            </div>
            {reduceMotion ? (
              <Badge variant="secondary">Motion reduced</Badge>
            ) : (
              <Badge variant="outline">Full motion</Badge>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[90rem] gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:px-6">
        <main>
          <div className="mb-4 flex flex-wrap gap-2">
            {HERO_SECTIONS.map((s) => (
              <Button
                key={s.id}
                type="button"
                size="sm"
                variant={s.id === sectionId ? "default" : "outline"}
                onClick={() => {
                  setSectionId(s.id)
                  setPreset(s.defaultPreset)
                }}
              >
                {s.title}
              </Button>
            ))}
          </div>

          <div className="mb-4 rounded-xl border border-border/60 bg-muted/30 p-4">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Motion preset
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {presetButtons.map((p) => (
                <Button
                  key={p.id}
                  type="button"
                  size="sm"
                  variant={preset === p.id ? "default" : "secondary"}
                  onClick={() => setPreset(p.id)}
                >
                  {p.label}
                </Button>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              {presetButtons.find((p) => p.id === preset)?.skillRef} —{" "}
              {presetButtons.find((p) => p.id === preset)?.description}
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-border shadow-sm">
            <HeroStage
              key={`${sectionId}-${preset}-${reduceMotion}`}
              sectionId={sectionId}
              preset={preset}
              reduceMotion={reduceMotion}
            />
          </div>

          <section className="mt-4 rounded-xl border border-border/60 p-4 text-sm">
            <p className="font-medium">{section.title}</p>
            <p className="mt-1 text-muted-foreground">Mood: {section.mood}</p>
            <p className="mt-2 text-muted-foreground">{section.composition}</p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-muted-foreground">
              {section.skillPatterns.map((pattern) => (
                <li key={pattern}>{pattern}</li>
              ))}
            </ul>
          </section>
        </main>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <WorkflowPanel sectionId={sectionId} />
        </aside>
      </div>
    </div>
  )
}