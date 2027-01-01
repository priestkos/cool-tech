import { useShapeContext } from "@/components/tahoeui/lib/shape-context"
import { useSizeContext } from "@/components/tahoeui/lib/size-context"
import { Button } from "@/components/tahoeui/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/tahoeui/ui/select"
import { Tabs, TabsItem } from "@/components/tahoeui/ui/tabs"
import { ACCENT_LABELS, type AccentName, type ThemeMode } from "@/lib/chrome"

type AppChromeProps = {
  accent: AccentName
  theme: ThemeMode
  onAccent: (accent: AccentName) => void
  onTheme: (theme: ThemeMode) => void
}

export function AppChrome({ accent, theme, onAccent, onTheme }: AppChromeProps) {
  const { shape, setShape } = useShapeContext()
  const { size, setSize } = useSizeContext()

  return (
    <div
      data-testid="chrome-controls"
      className="flex flex-wrap items-center gap-3"
    >
      <label className="flex items-center gap-2 text-subtitle">
        Accent
        <Select value={accent} onValueChange={(value) => onAccent(value as AccentName)}>
          <SelectTrigger aria-label="Accent colour" data-testid="accent-select" />
          <SelectContent>
            {(Object.keys(ACCENT_LABELS) as AccentName[]).map((name, index) => (
              <SelectItem key={name} index={index} value={name}>
                {ACCENT_LABELS[name]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </label>

      <Tabs
        aria-label="Theme"
        selectedIndex={theme === "system" ? 0 : theme === "light" ? 1 : 2}
        onSelect={(index) => onTheme(index === 0 ? "system" : index === 1 ? "light" : "dark")}
        data-testid="theme-tabs"
      >
        <TabsItem index={0} label="System" />
        <TabsItem index={1} label="Light" />
        <TabsItem index={2} label="Dark" />
      </Tabs>

      <Tabs
        aria-label="Shape"
        selectedIndex={shape === "rounded" ? 0 : shape === "pill" ? 1 : 2}
        onSelect={(index) => setShape(index === 0 ? "rounded" : index === 1 ? "pill" : "sharp")}
      >
        <TabsItem index={0} label="Rounded" />
        <TabsItem index={1} label="Pill" />
        <TabsItem index={2} label="Sharp" />
      </Tabs>

      <Tabs
        aria-label="Size"
        selectedIndex={size === "default" ? 0 : 1}
        onSelect={(index) => setSize(index === 0 ? "default" : "compact")}
      >
        <TabsItem index={0} label="Default" />
        <TabsItem index={1} label="Compact" />
      </Tabs>

      <Button
        variant="secondary"
        data-testid="accent-cycle"
        onClick={() => {
          const keys = Object.keys(ACCENT_LABELS) as AccentName[]
          const idx = keys.indexOf(accent)
          onAccent(keys[(idx + 1) % keys.length] ?? "lake")
        }}
      >
        Cycle accent
      </Button>
    </div>
  )
}