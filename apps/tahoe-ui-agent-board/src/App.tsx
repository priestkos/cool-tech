import { useEffect, useId, useState } from "react"
import { Toaster } from "@/components/tahoeui/ui/toast"
import { Tabs, TabsItem, TabsPanel } from "@/components/tahoeui/ui/tabs"
import { AppChrome } from "@/components/AppChrome"
import { ComponentGallery } from "@/components/ComponentGallery"
import { GrowthBoard } from "@/components/GrowthBoard"
import { ACCENT_LABELS, applyChrome, type AccentName, type ThemeMode } from "@/lib/chrome"

export default function App() {
  const [view, setView] = useState(0)
  const [accent, setAccent] = useState<AccentName>("lake")
  const [theme, setTheme] = useState<ThemeMode>("system")
  const idPrefix = useId()

  useEffect(() => {
    applyChrome(accent, theme)
  }, [accent, theme])

  return (
    <div data-testid="tahoe-agent-board" className="mx-auto flex min-h-dvh max-w-[1500px] flex-col gap-4 px-4 py-4">
      <Toaster />
      <header className="space-y-3 border-b border-border/70 pb-4">
        <hgroup className="space-y-1">
          <h1 className="text-title font-medium tracking-tight">Tahoe UI Agent Board</h1>
          <p className="text-muted-foreground max-w-3xl text-subtitle">
            Pinned <code className="text-xs">tahoeui@0.1.4</code> — interactive gallery of all{" "}
            {Object.keys(ACCENT_LABELS).length} accent presets and 26 components, plus an offline mock-agent growth
            handoff.
          </p>
        </hgroup>
        <AppChrome accent={accent} theme={theme} onAccent={setAccent} onTheme={setTheme} />
      </header>

      <Tabs
        aria-label="Demo views"
        selectedIndex={view}
        onSelect={setView}
        idPrefix={idPrefix}
        data-testid="main-tabs"
      >
        <TabsItem index={0} label="Component gallery" />
        <TabsItem index={1} label="Growth board" />
        <TabsPanel index={0} selectedIndex={view} idPrefix={idPrefix} className="pt-4">
          <ComponentGallery />
        </TabsPanel>
        <TabsPanel index={1} selectedIndex={view} idPrefix={idPrefix} className="pt-4">
          <GrowthBoard />
        </TabsPanel>
      </Tabs>
    </div>
  )
}