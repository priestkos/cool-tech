import { Copy, ImageIcon, Upload } from "lucide-react"
import { useCallback, useEffect, useMemo, useState } from "react"
import {
  getGyroPermission,
  hasWebGpu,
  requestGyroPermission,
  type GyroPermission,
  type ImgAutoParallaxElement,
} from "img-auto-parallax"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { ParallaxStage } from "@/components/ParallaxStage"
import { resolveBackendBadge } from "@/lib/backend-badge"
import { formatParallaxSnippet } from "@/lib/snippet"
import {
  clampFocusBlur,
  clampStrength,
  FOCUS_BLUR_DEFAULT,
  sliderFromStrength,
  strengthFromSlider,
  STRENGTH_DEFAULT,
} from "@/lib/sliders"
import { publicUrl } from "@/lib/public-url"
import { buildTriggerAttribute, type TriggerToggles } from "@/lib/triggers"

const GALLERY = [
  { id: "lake", src: publicUrl("samples/lake.jpg"), label: "Lake" },
  { id: "city", src: publicUrl("samples/city.jpg"), label: "City" },
  { id: "flower", src: publicUrl("samples/flower.jpg"), label: "Flower" },
] as const

const FALLBACK_DEPTH = publicUrl("samples/lake.depth.png")

type UserImage = { id: string; src: string; label: string }

function badgeClass(variant: ReturnType<typeof resolveBackendBadge>["variant"]): string {
  switch (variant) {
    case "webgpu":
      return "bg-emerald-500/15 text-emerald-200 border-emerald-500/30"
    case "webgl":
      return "bg-sky-500/15 text-sky-200 border-sky-500/30"
    case "static":
      return "bg-zinc-500/15 text-zinc-200 border-zinc-500/30"
    case "pending":
      return "bg-amber-500/15 text-amber-100 border-amber-500/30"
    case "unsupported":
      return "bg-rose-500/15 text-rose-100 border-rose-500/30"
    default: {
      const _exhaustive: never = variant
      return _exhaustive
    }
  }
}

export default function App() {
  const [selected, setSelected] = useState<string>(GALLERY[0].src)
  const [userImages, setUserImages] = useState<UserImage[]>([])
  const [triggers, setTriggers] = useState<TriggerToggles>({
    hover: true,
    scroll: true,
    gyro: false,
  })
  const [strength, setStrength] = useState(STRENGTH_DEFAULT)
  const [focusBlur, setFocusBlur] = useState(FOCUS_BLUR_DEFAULT)
  const [showDepth, setShowDepth] = useState(false)
  const [webGpuAvailable] = useState(() => hasWebGpu())
  const [gyroPermission, setGyroPermission] = useState<GyroPermission>(() => getGyroPermission())
  const [renderer, setRenderer] = useState<ReturnType<typeof resolveBackendBadge> | null>(null)
  const [copyHint, setCopyHint] = useState<string | null>(null)

  const triggerAttr = useMemo(() => buildTriggerAttribute(triggers), [triggers])

  const allImages = useMemo(() => [...GALLERY, ...userImages], [userImages])
  const active = allImages.find((item) => item.src === selected) ?? GALLERY[0]

  const onStats = useCallback(
    (el: ImgAutoParallaxElement) => {
      const stats = el.stats
      setRenderer(
        resolveBackendBadge({
          hasWebGpu: webGpuAvailable,
          renderer: stats.renderer,
          state: el.state,
        }),
      )
    },
    [webGpuAvailable],
  )

  useEffect(() => {
    const id = window.setInterval(() => setGyroPermission(getGyroPermission()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const onDropFiles = (files: FileList | null) => {
    if (!files?.length) return
    const next: UserImage[] = []
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) continue
      const src = URL.createObjectURL(file)
      next.push({ id: crypto.randomUUID(), src, label: file.name })
    }
    if (!next.length) return
    setUserImages((prev) => [...prev, ...next])
    setSelected(next[0].src)
  }

  const snippet = formatParallaxSnippet({
    src: active.src.startsWith("blob:") ? "./your-photo.jpg" : active.src,
    alt: active.label,
    model: "fastdepth",
    trigger: triggerAttr,
    strength,
    focusBlur,
  })

  const copySnippet = async () => {
    await navigator.clipboard.writeText(snippet)
    setCopyHint("Copied HTML snippet")
    window.setTimeout(() => setCopyHint(null), 2000)
  }

  const requestGyro = async () => {
    const result = await requestGyroPermission()
    setGyroPermission(result)
  }

  const badge = renderer ?? resolveBackendBadge({ hasWebGpu: webGpuAvailable, renderer: null })

  return (
    <div className="min-h-screen">
      <header className="border-b border-border/80 bg-card/40">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">cool-tech demo</p>
            <h1 className="text-2xl font-semibold tracking-tight">img-auto-parallax Lab</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Real <code className="text-foreground">img-auto-parallax@0.3.2</code> on-device depth and
              parallax — no runtime network calls.
            </p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <Badge className={badgeClass(badge.variant)} variant="outline">
              {badge.label}
            </Badge>
            <p className="max-w-xs text-right text-xs text-muted-foreground">{badge.detail}</p>
          </div>
        </div>
      </header>

      <main className="mx-auto grid min-w-0 max-w-7xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Gallery</CardTitle>
              <CardDescription>
                Committed samples plus drag-and-drop photos (processed only in this browser).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {allImages.map((item) => (
                  <button
                    key={item.src}
                    type="button"
                    onClick={() => setSelected(item.src)}
                    className={`overflow-hidden rounded-lg border text-left transition ${
                      selected === item.src
                        ? "border-primary ring-2 ring-primary/40"
                        : "border-border hover:border-primary/40"
                    }`}
                  >
                    <img src={item.src} alt={item.label} className="aspect-[4/3] w-full object-cover" />
                    <p className="truncate px-2 py-1 text-xs text-muted-foreground">{item.label}</p>
                  </button>
                ))}
              </div>
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  onDropFiles(e.dataTransfer.files)
                }}
                className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 px-4 py-8 text-center"
              >
                <Upload className="size-6 text-muted-foreground" />
                <p className="text-sm font-medium">Drop a photo here</p>
                <p className="text-xs text-muted-foreground">JPEG/PNG/WebP · stays on-device</p>
                <label className="inline-flex cursor-pointer items-center justify-center rounded-md border border-transparent bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground hover:bg-secondary/80">
                  Choose file
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => onDropFiles(e.target.files)}
                  />
                </label>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ImageIcon className="size-5" />
                Plain vs parallax
              </CardTitle>
              <CardDescription>
                Left: normal <code>&lt;img&gt;</code>. Right: live depth + parallax with current controls.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2">
                <figure className="space-y-2">
                  <figcaption className="text-xs font-medium text-muted-foreground">Plain</figcaption>
                  <img src={active.src} alt={active.label} className="w-full rounded-md border border-border" />
                </figure>
                <figure className="space-y-2">
                  <figcaption className="text-xs font-medium text-muted-foreground">
                    {showDepth ? "Depth map view" : "Parallax"}
                  </figcaption>
                  <ParallaxStage
                    options={{
                      src: active.src,
                      alt: active.label,
                      trigger: triggerAttr,
                      strength,
                      focusBlur,
                      showDepth,
                      model: "fastdepth",
                      onStats,
                    }}
                  />
                </figure>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>WebGL fallback (precompiled depth)</CardTitle>
              <CardDescription>
                Committed <code>src-depth</code> map on the lake sample — no ONNX model required on this
                card.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ParallaxStage
                options={{
                  src: GALLERY[0].src,
                  alt: "Lake with precompiled depth",
                  srcDepth: FALLBACK_DEPTH,
                  renderer: "webgl",
                  layer: "image",
                  trigger: "hover",
                  strength: 0.04,
                  focusBlur: 0,
                  showDepth: false,
                }}
                className="max-w-md"
              />
            </CardContent>
          </Card>
        </section>

        <aside className="min-w-0 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Controls</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-3">
                <Label>Triggers</Label>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm">Mouse / hover</span>
                  <Switch
                    checked={triggers.hover}
                    onCheckedChange={(hover) => setTriggers((t) => ({ ...t, hover: Boolean(hover) }))}
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm">Scroll</span>
                  <Switch
                    checked={triggers.scroll}
                    onCheckedChange={(scroll) => setTriggers((t) => ({ ...t, scroll: Boolean(scroll) }))}
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm">Gyro / tilt</span>
                  <Switch
                    checked={triggers.gyro}
                    onCheckedChange={(gyro) => setTriggers((t) => ({ ...t, gyro: Boolean(gyro) }))}
                  />
                </div>
                {triggers.gyro && (
                  <div className="rounded-md border border-border bg-muted/20 p-3 text-xs text-muted-foreground">
                    <p>Gyro permission: <strong className="text-foreground">{gyroPermission}</strong></p>
                    {gyroPermission === "prompt" && (
                      <Button type="button" size="sm" className="mt-2" onClick={requestGyro}>
                        Request motion access
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <Separator />

              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <Label>Strength</Label>
                  <span className="tabular-nums text-muted-foreground">{strength.toFixed(3)}</span>
                </div>
                <Slider
                  value={[sliderFromStrength(strength)]}
                  max={100}
                  step={1}
                  onValueChange={(v) => {
                    const values = Array.isArray(v) ? v : [v]
                    const pct = values[0] ?? sliderFromStrength(STRENGTH_DEFAULT)
                    setStrength(clampStrength(strengthFromSlider(pct)))
                  }}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <Label>Depth of field</Label>
                  <span className="tabular-nums text-muted-foreground">{focusBlur.toFixed(2)}</span>
                </div>
                <Slider
                  value={[focusBlur * 100]}
                  max={100}
                  step={1}
                  onValueChange={(v) => {
                    const values = Array.isArray(v) ? v : [v]
                    const pct = values[0] ?? 0
                    setFocusBlur(clampFocusBlur(pct / 100))
                  }}
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="depth-view">Live depth map</Label>
                <Switch id="depth-view" checked={showDepth} onCheckedChange={(v) => setShowDepth(Boolean(v))} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>HTML snippet</CardTitle>
              <CardDescription>Copy a drop-in element with the current trigger and sliders.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <pre className="max-h-40 overflow-auto break-all rounded-md border border-border bg-muted/30 p-3 text-[11px] leading-relaxed text-foreground">
                {snippet}
              </pre>
              <Button type="button" variant="secondary" className="w-full" onClick={copySnippet}>
                <Copy className="size-4" />
                Copy snippet
              </Button>
              {copyHint && <p className="text-center text-xs text-primary">{copyHint}</p>}
            </CardContent>
          </Card>
        </aside>
      </main>
    </div>
  )
}