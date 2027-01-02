import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { useCallback, useEffect, useState } from "react"
import { BokehScene } from "./BokehScene"
import { LENS_BY_KEY, LENS_ORDER, type LensKey, lensLabel, widestFNumber } from "./lens-catalog"
import { CAPTURE_FOCUS_DEPTHS, registerCaptureBridge } from "./capture-bridge"
import { defaultFocusForSubject } from "./scene-layout"

const DEFAULT_LENS: LensKey = "zuiko"
const DEFAULT_FOCUS = defaultFocusForSubject("cube")
const SLIDER_FOCUS_MIN = 0.45
const SLIDER_FOCUS_MAX = 1.65

function sliderScalar(next: number | readonly number[], fallback: number): number {
  if (typeof next === "number" && Number.isFinite(next)) return next
  const first = Array.isArray(next) ? next[0] : undefined
  return typeof first === "number" && Number.isFinite(first) ? first : fallback
}

export function UfoLensesLab() {
  const [lensKey, setLensKey] = useState<LensKey>(DEFAULT_LENS)
  const [focus, setFocus] = useState(DEFAULT_FOCUS)
  const [fNumber, setFNumber] = useState(() => widestFNumber(LENS_BY_KEY[DEFAULT_LENS]))
  const [compareAt, setCompareAt] = useState(0.5)
  const [pickedSubject, setPickedSubject] = useState<string | null>("cube")
  const [canvasReady, setCanvasReady] = useState(false)
  const [focusSliderMin, setFocusSliderMin] = useState(() =>
    Math.min(SLIDER_FOCUS_MIN, DEFAULT_FOCUS - 0.02),
  )
  const [focusSliderMax, setFocusSliderMax] = useState(() =>
    Math.max(SLIDER_FOCUS_MAX, DEFAULT_FOCUS + 0.02),
  )

  useEffect(() => {
    document.body.dataset.ready = canvasReady ? "true" : "false"
  }, [canvasReady])

  const onLensChange = useCallback((value: string | null) => {
    if (!value || !(value in LENS_BY_KEY)) return
    const key = value as LensKey
    setLensKey(key)
    setFNumber((prev) => Math.max(widestFNumber(LENS_BY_KEY[key]), Math.min(prev, 16)))
  }, [])

  const onFocusPick = useCallback((metres: number, subjectId: string) => {
    setFocus(metres)
    setPickedSubject(subjectId)
    setFocusSliderMin((prev) => Math.min(prev, metres))
    setFocusSliderMax((prev) => Math.max(prev, metres))
  }, [])

  useEffect(() => {
    registerCaptureBridge({
      setLensKey: (key) => onLensChange(key),
      setFocus: (metres) => {
        setFocus(metres)
        setPickedSubject(null)
        setFocusSliderMin((prev) => Math.min(prev, metres))
        setFocusSliderMax((prev) => Math.max(prev, metres))
      },
      focusSubject: (subject) => {
        const metres = CAPTURE_FOCUS_DEPTHS[subject]
        setFocus(metres)
        setPickedSubject(subject)
        setFocusSliderMin((prev) => Math.min(prev, metres))
        setFocusSliderMax((prev) => Math.max(prev, metres))
      },
      focusDepths: { ...CAPTURE_FOCUS_DEPTHS },
    })
  }, [onLensChange])

  const lens = LENS_BY_KEY[lensKey]
  const wideOpen = widestFNumber(lens)

  return (
    <div
      data-testid="lab-shell"
      className="bg-background text-foreground flex min-h-dvh flex-col lg:min-h-screen lg:flex-row"
    >
      <section className="relative min-h-[52dvh] flex-1 lg:min-h-dvh" aria-label="3D viewport">
        <BokehScene
          lensKey={lensKey}
          focus={focus}
          fNumber={fNumber}
          compareAt={compareAt}
          onFocusPick={onFocusPick}
          onReady={() => setCanvasReady(true)}
        />
        <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center gap-2 px-3">
          <Badge variant="secondary" className="bg-card/80 backdrop-blur">
            Lens bokeh left · disk blur right
          </Badge>
          {pickedSubject ? (
            <Badge variant="outline" className="bg-card/70 backdrop-blur">
              Focus target: {pickedSubject}
            </Badge>
          ) : null}
        </div>
      </section>

      <aside className="border-border w-full shrink-0 border-t p-4 lg:w-[22rem] lg:border-t-0 lg:border-l lg:overflow-y-auto">
        <Card className="border-none shadow-none">
          <CardHeader className="px-0 pt-0">
            <CardTitle className="text-lg">UFO Lenses Lab</CardTitle>
            <CardDescription>
              Photographic depth of field with pinned <code className="text-xs">ufo-lenses@0.1.1</code>. Click a shape to
              focus; drag the viewport to orbit.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5 px-0">
            <div className="space-y-2">
              <Label htmlFor="lens-select">Lens profile</Label>
              <Select value={lensKey} onValueChange={(v) => onLensChange(v)}>
                <SelectTrigger id="lens-select" className="w-full">
                  <SelectValue placeholder="Choose a lens" />
                </SelectTrigger>
                <SelectContent side="left" align="start">
                  {LENS_ORDER.map((key) => (
                    <SelectItem key={key} value={key}>
                      {lensLabel(key)} (ƒ/{LENS_BY_KEY[key].fNumber})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <MotionFields
              focus={focus}
              fNumber={fNumber}
              compareAt={compareAt}
              wideOpen={wideOpen}
              focusMin={focusSliderMin}
              focusMax={focusSliderMax}
              onFocus={(value) => {
                setFocus(value)
                setPickedSubject(null)
              }}
              onFNumber={setFNumber}
              onCompareAt={setCompareAt}
            />

            <Separator />

            <p className="text-muted-foreground text-xs leading-relaxed">
              Compare divider uses the library&apos;s <code>compareAt</code> mode: traced lens blur on the left, plain
              disk blur on the right. Built for WebGL2; verification uses SwiftShader, your browser uses the hardware GPU.
            </p>
          </CardContent>
        </Card>
      </aside>
    </div>
  )
}

function MotionFields({
  focus,
  fNumber,
  compareAt,
  wideOpen,
  focusMin,
  focusMax,
  onFocus,
  onFNumber,
  onCompareAt,
}: {
  focus: number
  fNumber: number
  compareAt: number
  wideOpen: number
  focusMin: number
  focusMax: number
  onFocus: (v: number) => void
  onFNumber: (v: number) => void
  onCompareAt: (v: number) => void
}) {
  return (
  <>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="focus-slider">Focus distance</Label>
              <span className="text-muted-foreground text-xs tabular-nums">{focus.toFixed(3)} m</span>
            </div>
            <Slider
              id="focus-slider"
              min={focusMin}
              max={focusMax}
              step={0.005}
              value={[Math.min(focusMax, Math.max(focusMin, focus))]}
              onValueChange={(value) => onFocus(sliderScalar(value, focus))}
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="aperture-slider">Aperture</Label>
              <span className="text-muted-foreground text-xs tabular-nums">ƒ/{fNumber.toFixed(1)}</span>
            </div>
            <Slider
              id="aperture-slider"
              min={wideOpen}
              max={16}
              step={0.1}
              value={[fNumber]}
              onValueChange={(value) => onFNumber(sliderScalar(value, fNumber))}
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="compare-slider">Compare split</Label>
              <span className="text-muted-foreground text-xs tabular-nums">{(compareAt * 100).toFixed(0)}%</span>
            </div>
            <Slider
              id="compare-slider"
              min={0.25}
              max={0.75}
              step={0.01}
              value={[compareAt]}
              onValueChange={(value) => onCompareAt(sliderScalar(value, compareAt))}
            />
          </div>
  </>
  )
}