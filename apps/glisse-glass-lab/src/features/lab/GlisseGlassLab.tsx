import { Glass, SegmentedControl, Select, Switch } from "glisse"
import { useState } from "react"
import { cn } from "@/lib/utils"
import { backdropById, BACKDROPS, type BackdropId } from "./backdrops"
import { ComponentGallery } from "./ComponentGallery"
import {
  GLASS_STYLE_OPTIONS,
  GlassLabProvider,
  useGlassLab,
  type GlassStyleId,
} from "./glass-style"
import { SettingsMock } from "./SettingsMock"
import { useFps } from "./use-fps"

function BackdropLayer({ id }: { id: BackdropId }) {
  const bd = backdropById(id)
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none fixed inset-0 -z-10 bg-cover bg-center",
        bd.className,
      )}
      style={bd.imageUrl ? { backgroundImage: `url(${bd.imageUrl})` } : undefined}
    />
  )
}

function LabChrome() {
  const fps = useFps()
  const { styleId, setStyleId, glass, tintEnabled, setTintEnabled } = useGlassLab()
  const [backdrop, setBackdrop] = useState<BackdropId>("photo")

  const styleItems = GLASS_STYLE_OPTIONS.map((o) => ({
    value: o.id,
    label: o.label.replace("Interactive ", "I·"),
  }))

  return (
    <div className="min-h-dvh pb-16">
      <BackdropLayer id={backdrop} />
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/40 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <div className="min-w-[140px] flex-1">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">cool-tech demo</p>
            <h1 className="text-base font-semibold">Glisse Glass Lab</h1>
          </div>
          <div
            className="rounded-lg border border-border/70 bg-card/80 px-3 py-1.5 font-mono text-xs tabular-nums"
            title="Measured with requestAnimationFrame"
          >
            {fps > 0 ? `${fps} FPS` : "… FPS"}
          </div>
          <Select
            aria-label="Backdrop"
            value={backdrop}
            onValueChange={(v) => setBackdrop(v as BackdropId)}
            items={BACKDROPS.map((b) => ({ value: b.id, label: b.label }))}
            style={{ width: 150 }}
          />
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-10 px-4 py-8">
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">Glass styles</h2>
              <p className="text-sm text-muted-foreground">
                Four upstream looks: regular / clear, with optional interactive lighting.
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <span>Tint</span>
              <Switch checked={tintEnabled} onCheckedChange={setTintEnabled} aria-label="Tint glass" />
            </label>
          </div>
          <SegmentedControl
            value={styleId}
            onValueChange={(v) => setStyleId(v as GlassStyleId)}
            items={styleItems}
          />
          <Glass
            variant={glass.variant}
            interactive={glass.interactive}
            tint={glass.tint}
            className="p-6"
            style={{ borderRadius: 28, minHeight: 120 }}
          >
            <p className="text-sm font-medium">Live glass surface</p>
            <p className="mt-1 text-xs text-foreground/80">
              Press and drag when interactive is on. Change the backdrop to see refraction shift.
            </p>
          </Glass>
        </section>

        <ComponentGallery />
        <SettingsMock />
      </main>
    </div>
  )
}

export function GlisseGlassLab() {
  return (
    <GlassLabProvider>
      <LabChrome />
    </GlassLabProvider>
  )
}