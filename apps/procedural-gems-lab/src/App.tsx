import { useState } from "react"
import type { Gem } from "procedural-gems"
import { AboutPanel } from "@/features/lab/AboutPanel"
import { GemViewer } from "@/features/lab/GemViewer"
import { PickerPanel } from "@/features/lab/PickerPanel"
import { ScrollMorphSection } from "@/features/lab/ScrollMorphSection"
import { useGemLab } from "@/features/lab/useGemLab"

export default function App() {
  const lab = useGemLab()
  const [, setGem] = useState<Gem | null>(null)

  return (
    <div className="mx-auto flex min-h-svh max-w-[1480px] flex-col gap-4 p-3 md:p-4">
      <header className="space-y-1">
        <h1 className="text-lg font-semibold tracking-tight md:text-xl">Procedural Gems Lab</h1>
        <p className="max-w-2xl text-xs text-muted-foreground">
          Offline lab around real{" "}
          <code className="text-[10px]">procedural-gems@0.2.0</code> · three@0.187.0 · ray-traced
          refraction, scroll morph, PNG export.
        </p>
      </header>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-stretch lg:gap-4">
        <aside className="w-full shrink-0 lg:max-w-sm lg:overflow-y-auto">
          <PickerPanel
            options={lab.options}
            onPatch={lab.patch}
            onRandomizeSeed={lab.randomizeSeed}
            exporting={lab.exporting}
            setExporting={lab.setExporting}
          />
        </aside>
        <main className="flex min-h-[320px] flex-1 flex-col gap-2">
          <GemViewer options={lab.options} onGemReady={setGem} />
        </main>
      </div>

      <ScrollMorphSection />

      <footer className="pb-8">
        <AboutPanel />
      </footer>
    </div>
  )
}