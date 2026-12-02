import {
  Button,
  Glass,
  SearchField,
  SegmentedControl,
  Select,
  Slider,
  Stepper,
  Switch,
} from "glisse"
import { useState } from "react"
import { useGlassLab } from "./glass-style"

export function SettingsMock() {
  const { glass } = useGlassLab()
  const [refraction, setRefraction] = useState(72)
  const [level, setLevel] = useState(2)
  const [reduceMotion, setReduceMotion] = useState(true)
  const [quality, setQuality] = useState("high")
  const [theme, setTheme] = useState<string | null>("auto")

  return (
    <section id="settings" className="space-y-4">
      <header>
        <h2 className="text-lg font-semibold tracking-tight">Settings mock</h2>
        <p className="text-sm text-muted-foreground">
          A compact panel like system preferences — real Glisse controls only.
        </p>
      </header>
      <Glass
        variant={glass.variant}
        interactive={glass.interactive}
        tint={glass.tint}
        className="mx-auto max-w-md p-5"
        style={{ borderRadius: 24 }}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Display &amp; Glass</p>
            <p className="text-xs text-foreground/75">Lab preferences</p>
          </div>
          <Button size="sm" variant="filled">
            Apply
          </Button>
        </div>
        <SearchField aria-label="Find setting" placeholder="Find a setting" style={{ width: "100%", marginBottom: 16 }} />
        <div className="space-y-5 text-sm">
          <label className="flex items-center justify-between gap-4">
            <span>Reduce motion behind glass</span>
            <Switch checked={reduceMotion} onCheckedChange={setReduceMotion} aria-label="Motion" />
          </label>
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-foreground/75">
              <span>Refraction strength</span>
              <span>{refraction}%</span>
            </div>
            <Slider value={refraction} onValueChange={setRefraction} min={0} max={100} aria-label="Refraction" />
          </div>
          <div className="flex items-center justify-between gap-4">
            <span>Quality preset</span>
            <Select
              aria-label="Quality"
              value={quality}
              onValueChange={setQuality}
              items={[
                { value: "low", label: "Low" },
                { value: "medium", label: "Medium" },
                { value: "high", label: "High" },
              ]}
              style={{ width: 140 }}
            />
          </div>
          <SegmentedControl
            value={theme}
            onValueChange={setTheme}
            items={[
              { value: "auto", label: "Auto" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
          <div className="flex items-center justify-between gap-4">
            <span>Zoom steps</span>
            <Stepper value={level} onValueChange={setLevel} min={1} max={5} aria-label="Zoom" />
          </div>
        </div>
      </Glass>
    </section>
  )
}