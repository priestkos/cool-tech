import { useCallback, useMemo, useRef, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PhaseInfoPanel } from "@/features/PhaseInfoPanel"
import { useInkworksSheet } from "@/hooks/useInkworksSheet"
import {
  kitFrameUrl,
  speedLabel,
  stepPhase,
  type InkworksSheetBridge,
} from "@/lib/inkworks-bridge"

const MECHANISMS = [
  { id: "engine", label: "Engine" },
  { id: "pump", label: "Pump" },
  { id: "starter", label: "Starter" },
] as const

type MechanismId = (typeof MECHANISMS)[number]["id"]
type LayoutId = "sheet" | "figure"

export default function App() {
  const [mechanism, setMechanism] = useState<MechanismId>("engine")
  const [layout, setLayout] = useState<LayoutId>("sheet")
  const [frameReady, setFrameReady] = useState(false)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const src = useMemo(() => kitFrameUrl(mechanism, layout), [mechanism, layout])

  const { sheet } = useInkworksSheet(iframeRef, frameReady)

  const onFrameLoad = useCallback(() => {
    setFrameReady(true)
  }, [])

  const withDoc = useCallback((fn: (doc: Document, bridge: InkworksSheetBridge) => void) => {
    const win = iframeRef.current?.contentWindow
    const doc = iframeRef.current?.contentDocument
    const bridge = win ? (win as Window & { __sheet?: InkworksSheetBridge }).__sheet : undefined
    if (!doc || !bridge) return
    fn(doc, bridge)
  }, [])

  const setPlaying = (playing: boolean) => sheet?.setPlaying(playing)

  const setSlow = (slow: number) => {
    withDoc((doc, bridge) => {
      bridge.state.slow = slow
      doc.querySelectorAll("#slowSeg button").forEach((x) => {
        const btn = x as HTMLButtonElement
        btn.classList.toggle("on", Number(btn.dataset.s) === slow)
      })
      const sv = doc.getElementById("slowVal")
      if (sv) sv.textContent = `${speedLabel(slow)} speed`
    })
  }

  const setThrottle = (value: number) => {
    withDoc((doc, bridge) => {
      bridge.state.input = value
      const drive = doc.getElementById("drive") as HTMLInputElement | null
      if (drive) {
        drive.value = String(Math.round(value * 100))
        drive.dispatchEvent(new Event("input", { bubbles: true }))
      }
    })
  }

  const toggleOrbit = (on: boolean) => {
    withDoc((doc, bridge) => {
      if (bridge.state.layers.orbit === on) return
      const btn = doc.querySelector('.tog[data-layer="orbit"]') as HTMLButtonElement | null
      btn?.click()
    })
  }

  const setFocusUnit = (i: number) => sheet?.setFocus(i)

  return (
    <div className="bg-background text-foreground min-h-dvh">
      <header className="border-b px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Inkworks Drafting Lab</h1>
            <p className="text-muted-foreground mt-1 max-w-2xl text-sm">
              Offline walkthrough around the real Inkworks mechanism sheet — scrub, step, orbit, and follow
              individual cylinders.
            </p>
          </div>
          <Badge variant="secondary" className="shrink-0">
            commit 8769b7d · MIT kit
          </Badge>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1600px] gap-4 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_340px] sm:px-6">
        <div className="flex min-w-0 flex-col gap-3">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Hosted sheet</CardTitle>
              <CardDescription>Real kit page in an iframe (`?m=` / `?layout=`). Controls below mirror the kit where the API allows.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <Tabs value={mechanism} onValueChange={(v) => setMechanism(v as MechanismId)}>
                  <TabsList aria-label="Mechanism">
                    {MECHANISMS.map((m) => (
                      <TabsTrigger key={m.id} value={m.id} className="focus-visible:ring-2">
                        {m.label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
                <Tabs value={layout} onValueChange={(v) => setLayout(v as LayoutId)}>
                  <TabsList aria-label="Layout">
                    <TabsTrigger value="sheet" className="focus-visible:ring-2">
                      Sheet
                    </TabsTrigger>
                    <TabsTrigger value="figure" className="focus-visible:ring-2">
                      Figure
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <iframe
                ref={iframeRef}
                title="Inkworks interactive drafting sheet"
                src={src}
                className="border-input bg-muted/30 h-[min(72vh,820px)] w-full max-w-full rounded-lg border shadow-inner"
                onLoad={() => {
                  setFrameReady(false)
                  requestAnimationFrame(() => onFrameLoad())
                }}
              />

              <p className="text-muted-foreground text-xs">
                The cycle chart, callouts, and layer toggles live inside the kit UI. Focus the iframe and use Space /
                arrow keys to pause and step phases (kit behaviour).
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Playback mirrors</CardTitle>
              <CardDescription>Bound to `window.__sheet` — throttle slider ID `drive` stays in the kit DOM.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" className="focus-visible:ring-2" onClick={() => setPlaying(!(sheet?.state.playing ?? true))}>
                  {sheet?.state.playing ? "Pause" : "Play"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="focus-visible:ring-2"
                  onClick={() => sheet && stepPhase(sheet, -1)}
                  disabled={!sheet}
                >
                  Prev phase
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="focus-visible:ring-2"
                  onClick={() => sheet && stepPhase(sheet, 1)}
                  disabled={!sheet}
                >
                  Next phase
                </Button>
              </div>
              <Separator orientation="vertical" className="hidden h-8 sm:block" />
              <div className="flex flex-wrap gap-2" role="group" aria-label="Speed divisors">
                {(sheet?.mech.speeds ?? [200, 60, 12]).map((s) => (
                  <Button
                    key={s}
                    type="button"
                    size="sm"
                    variant={sheet?.state.slow === s ? "default" : "outline"}
                    className="focus-visible:ring-2"
                    aria-pressed={sheet?.state.slow === s}
                    onClick={() => setSlow(s)}
                  >
                    {speedLabel(s)}
                  </Button>
                ))}
              </div>
              {mechanism === "engine" ? (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Follow cylinder">
                  {[0, 1, 2, 3].map((i) => (
                    <Button
                      key={i}
                      type="button"
                      size="sm"
                      variant={sheet?.state.focus === i ? "default" : "outline"}
                      className="focus-visible:ring-2"
                      aria-pressed={sheet?.state.focus === i}
                      onClick={() => setFocusUnit(i)}
                    >
                      Cyl {i + 1}
                    </Button>
                  ))}
                </div>
              ) : null}
              <div className="flex items-center gap-2">
                <Switch
                  id="orbit"
                  checked={sheet?.state.layers.orbit ?? false}
                  onCheckedChange={toggleOrbit}
                  aria-label="Auto orbit camera"
                />
                <Label htmlFor="orbit">Orbit</Label>
              </div>
              <div className="min-w-[200px] flex-1 space-y-2">
                <Label htmlFor="throttle-mirror">{sheet?.mech.driver.inputLabel ?? "Input"}</Label>
                <Slider
                  id="throttle-mirror"
                  min={0}
                  max={100}
                  step={1}
                  value={[Math.round((sheet?.state.input ?? 0) * 100)]}
                  onValueChange={(value) => {
                    const v = Array.isArray(value) ? value[0] : value
                    setThrottle(v / 100)
                  }}
                  className="focus-visible:ring-2"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <aside className="min-h-[320px] lg:min-h-0">
          <PhaseInfoPanel sheet={sheet} />
        </aside>
      </main>
    </div>
  )
}
