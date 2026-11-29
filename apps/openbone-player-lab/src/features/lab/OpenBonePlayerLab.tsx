import "@/openbone/element-types"

import type { OpenBonePlayerElement } from "@openbone/player"
import {
  Info,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react"
import { useCallback, useEffect, useId, useRef, useState } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { RIGS, type RigId } from "@/openbone/rigs"
import { cn } from "@/lib/utils"

import { AboutPanel } from "./AboutPanel"

type PlayMode = "state-machine" | "animation"
type RendererMode = "webgl" | "canvas"

type LogLine =
  | { kind: "state"; layer: string; from: string | null; to: string }
  | { kind: "event"; name: string }
  | { kind: "system"; text: string }

const BUS_NAMES = ["sfx", "music", "ui"] as const

export function OpenBonePlayerLab() {
  const audioCtxRef = useRef<AudioContext | null>(null)
  const audioLogOnce = useRef(false)
  const [playerEl, setPlayerEl] = useState<OpenBonePlayerElement | null>(null)
  const [rigId, setRigId] = useState<RigId>("knight")
  const [playMode, setPlayMode] = useState<PlayMode>("state-machine")
  const [animationName, setAnimationName] = useState("idle")
  const [renderer, setRenderer] = useState<RendererMode>("webgl")
  const [loadState, setLoadState] = useState<"idle" | "loading" | "ready" | "error">("idle")
  const [loadError, setLoadError] = useState<string | null>(null)
  const [audioUnlocked, setAudioUnlocked] = useState(false)
  const [muted, setMuted] = useState(false)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [skin, setSkin] = useState("default")
  const [skins, setSkins] = useState<string[]>(["default"])
  const [walk, setWalk] = useState(false)
  const [walkerSpeed, setWalkerSpeed] = useState(1)
  const [busMuted, setBusMuted] = useState<Record<string, boolean>>({})
  const [log, setLog] = useState<LogLine[]>([])
  const [fallbackNote, setFallbackNote] = useState<string | null>(null)
  const logId = useId()

  const rig = RIGS[rigId]

  const pushLog = useCallback((line: LogLine) => {
    setLog((prev) => [line, ...prev].slice(0, 40))
  }, [])

  const unlockAudio = useCallback(async () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext()
    }
    const ctx = audioCtxRef.current
    if (ctx.state === "suspended") await ctx.resume()
    if (playerEl) {
      playerEl.audioContext = ctx
    }
    setAudioUnlocked(true)
    if (!audioLogOnce.current) {
      audioLogOnce.current = true
      pushLog({ kind: "system", text: "AudioContext resumed (user gesture)." })
    }
  }, [playerEl, pushLog])

  useEffect(() => {
    setWalk(false)
    setWalkerSpeed(1)
    setAnimationName(RIGS[rigId].animations[0] ?? "idle")
    setPlaying(true)
    setLoadState("loading")
    setLoadError(null)
  }, [rigId])

  useEffect(() => {
    if (!playerEl) return
    if (audioCtxRef.current) {
      playerEl.audioContext = audioCtxRef.current
    }

    const onLoad = () => {
      setLoadState("ready")
      setLoadError(null)
      const p = playerEl.player
      if (p) {
        p.speed = speed
        setSkins(p.skins.length ? [...p.skins] : ["default"])
        setSkin(p.skins[0] ?? "default")
        const buses = playerEl.buses
        const next: Record<string, boolean> = {}
        for (const b of buses) next[b.name] = b.muted
        setBusMuted(next)
        if (renderer === "webgl" && !document.createElement("canvas").getContext("webgl2")) {
          setFallbackNote("WebGL2 unavailable — OpenBone falls back to Canvas 2D renderer.")
        } else {
          setFallbackNote(renderer === "canvas" ? "Canvas 2D renderer selected." : null)
        }
      }
      pushLog({ kind: "system", text: `${rig.label} loaded.` })
      if (rigId === "knight" && playMode === "state-machine") {
        playerEl.setInput("walk", walk)
      }
      if (rigId === "walker" && playMode === "state-machine") {
        playerEl.setInput("walk", walk)
        playerEl.setInput("speed", walkerSpeed)
      }
    }

    const onEvent = (e: Event) => {
      const ce = e as CustomEvent<{ name: string }>
      pushLog({ kind: "event", name: ce.detail.name })
    }

    const onState = (e: Event) => {
      const ce = e as CustomEvent<{ layer: string; from: string | null; to: string }>
      pushLog({
        kind: "state",
        layer: ce.detail.layer,
        from: ce.detail.from,
        to: ce.detail.to,
      })
    }

    playerEl.addEventListener("openbone-load", onLoad)
    playerEl.addEventListener("openbone-event", onEvent)
    playerEl.addEventListener("openbone-state", onState)

    setLoadState("loading")
    setLoadError(null)

    const failTimer = window.setTimeout(() => {
      setLoadState((s) => {
        if (s === "loading") {
          setLoadError("Could not load the .obone document or its assets (timeout).")
          return "error"
        }
        return s
      })
    }, 25000)

    return () => {
      window.clearTimeout(failTimer)
      playerEl.removeEventListener("openbone-load", onLoad)
      playerEl.removeEventListener("openbone-event", onEvent)
      playerEl.removeEventListener("openbone-state", onState)
    }
    // speed/walk/walkerSpeed applied via dedicated effects — omit here to avoid spurious "loading" overlay.
  }, [playerEl, playMode, pushLog, rig.label, rigId, renderer])

  useEffect(() => {
    if (!playerEl?.player || loadState !== "ready") return
    playerEl.player.speed = speed
  }, [loadState, playerEl, speed])

  useEffect(() => {
    if (!playerEl || loadState !== "ready") return
    playerEl.setMuted(muted)
  }, [loadState, muted, playerEl])

  useEffect(() => {
    if (!playerEl || loadState !== "ready") return
    playerEl.setSkin(skin)
  }, [loadState, playerEl, skin])

  useEffect(() => {
    if (!playerEl || loadState !== "ready") return
    if (playMode !== "state-machine") return
    if (rigId === "knight" || rigId === "walker") {
      playerEl.setInput("walk", walk)
    }
    if (rigId === "walker") {
      playerEl.setInput("speed", walkerSpeed)
    }
  }, [loadState, playMode, playerEl, rigId, walk, walkerSpeed])

  const fire = (name: string) => {
    void unlockAudio()
    playerEl?.fire(name)
  }

  const togglePlay = () => {
    if (!playerEl?.player) return
    if (playing) {
      playerEl.pause()
      setPlaying(false)
    } else {
      void unlockAudio()
      playerEl.play()
      setPlaying(true)
    }
  }

  const playerKey = `${rigId}-${renderer}-${playMode}-${animationName}`

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b border-border/80 bg-card/60 px-4 py-3 backdrop-blur sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-lg font-semibold tracking-tight sm:text-xl">
              OpenBone Player Lab
            </h1>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Real <code className="text-[0.7rem]">@openbone/player@0.4.13</code> · offline rigs
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!audioUnlocked && (
              <Button type="button" variant="secondary" size="sm" onClick={() => void unlockAudio()}>
                Unlock audio
              </Button>
            )}
            <Sheet>
              <SheetTrigger render={<Button type="button" variant="outline" size="sm" />}>
                <Info className="size-3.5" aria-hidden />
                About
              </SheetTrigger>
              <SheetContent side="right" className="w-[min(100vw,420px)]">
                <SheetHeader>
                  <SheetTitle>About</SheetTitle>
                  <SheetDescription>Credits and architecture notes</SheetDescription>
                </SheetHeader>
                <AboutPanel />
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-4 px-4 py-4 sm:px-6 lg:grid-cols-[1fr_320px] lg:gap-6">
        <section className="min-w-0 space-y-3" aria-labelledby="viewport-heading">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="viewport-heading" className="sr-only">
              Player viewport
            </h2>
            <Tabs value={rigId} onValueChange={(v) => setRigId(v as RigId)}>
              <TabsList aria-label="Sample rig">
                {(["knight", "walker", "button"] as RigId[]).map((id) => (
                  <TabsTrigger key={id} value={id}>
                    {RIGS[id].label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <Select value={renderer} onValueChange={(v) => setRenderer(v as RendererMode)}>
              <SelectTrigger className="w-[140px]" aria-label="Renderer">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="webgl">WebGL</SelectItem>
                <SelectItem value="canvas">Canvas 2D</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Card className="overflow-hidden">
            <CardContent className="relative p-0">
              <div
                className={cn(
                  "relative flex w-full items-center justify-center bg-muted/30",
                  "aspect-[3/2] max-h-[min(52vh,480px)] sm:aspect-video",
                )}
              >
                {loadState === "loading" && (
                  <p className="absolute z-10 rounded-md bg-background/90 px-3 py-2 text-sm shadow-sm">
                    Loading {rig.label}…
                  </p>
                )}
                {loadState === "error" && (
                  <p className="absolute z-10 max-w-sm rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {loadError}
                  </p>
                )}
                <openbone-player
                  key={playerKey}
                  ref={(node: OpenBonePlayerElement | null) => setPlayerEl(node)}
                  src={rig.src}
                  state-machine={playMode === "state-machine" ? rig.stateMachine : undefined}
                  animation={
                    playMode === "animation" && animationName ? animationName : undefined
                  }
                  skin={skin}
                  renderer={renderer}
                  fit="contain"
                  autoplay="true"
                  muted={muted ? "true" : undefined}
                  style={{ width: "100%", height: "100%", display: "block" }}
                />
              </div>
              {(fallbackNote || rig.pointerNote) && (
                <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
                  {fallbackNote ?? rig.pointerNote}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Event log</CardTitle>
              <CardDescription>openbone-state / openbone-event</CardDescription>
            </CardHeader>
            <CardContent>
              <ul
                id={logId}
                className="max-h-36 space-y-1 overflow-y-auto font-mono text-[0.7rem] text-muted-foreground"
                aria-live="polite"
              >
                {log.length === 0 && <li className="text-muted-foreground/70">—</li>}
                {log.map((line, i) => (
                  <li key={`${line.kind}-${i}`}>
                    {line.kind === "state" && (
                      <>
                        <Badge variant="secondary" className="mr-1 text-[0.6rem]">
                          state
                        </Badge>
                        {line.layer}: {line.from ?? "∅"} → {line.to}
                      </>
                    )}
                    {line.kind === "event" && (
                      <>
                        <Badge variant="outline" className="mr-1 text-[0.6rem]">
                          event
                        </Badge>
                        {line.name}
                      </>
                    )}
                    {line.kind === "system" && line.text}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>

        <aside className="min-w-0 space-y-3" aria-label="Controls">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Playback</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="default" onClick={togglePlay}>
                  {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                  {playing ? "Pause" : "Play"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void unlockAudio()
                    setMuted((m) => !m)
                  }}
                >
                  {muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
                  {muted ? "Unmute" : "Mute"}
                </Button>
              </div>
              <div>
                <Label htmlFor="speed-slider">Speed ({speed.toFixed(2)}×)</Label>
                <Slider
                  id="speed-slider"
                  className="mt-2"
                  min={0.25}
                  max={2}
                  step={0.05}
                  value={[speed]}
                  aria-label={`Playback speed ${speed.toFixed(2)}x`}
                  onValueChange={(v) => setSpeed(Array.isArray(v) ? (v[0] ?? 1) : v)}
                />
              </div>
              <div>
                <Label htmlFor="skin-select">Skin</Label>
                <Select value={skin} onValueChange={(v) => v && setSkin(v)}>
                  <SelectTrigger id="skin-select" className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {skins.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {skins.length <= 1 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Official v0.4.13 examples only ship the default skin.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Mode</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Tabs value={playMode} onValueChange={(v) => setPlayMode(v as PlayMode)}>
                <TabsList className="w-full">
                  <TabsTrigger value="state-machine" className="flex-1">
                    State machine
                  </TabsTrigger>
                  <TabsTrigger value="animation" className="flex-1">
                    Animation
                  </TabsTrigger>
                </TabsList>
              </Tabs>
              {playMode === "animation" && rig.animations.length > 0 && (
                <Select value={animationName} onValueChange={(v) => v && setAnimationName(v)}>
                  <SelectTrigger aria-label="Animation name">
                    <SelectValue placeholder="Animation" />
                  </SelectTrigger>
                  <SelectContent>
                    {rig.animations.map((a) => (
                      <SelectItem key={a} value={a}>
                        {a}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </CardContent>
          </Card>

          {rig.booleanInputs.length > 0 && playMode === "state-machine" && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Inputs</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {rig.booleanInputs.map((input) => (
                  <div key={input.name} className="flex items-center justify-between gap-2">
                    <Label htmlFor={`input-${input.name}`}>{input.label}</Label>
                    <Switch
                      id={`input-${input.name}`}
                      checked={walk}
                      onCheckedChange={(on) => {
                        void unlockAudio()
                        setWalk(on)
                      }}
                    />
                  </div>
                ))}
                {rig.numberInputs?.map((input) => (
                  <div key={input.name}>
                    <Label htmlFor={`num-${input.name}`}>
                      {input.label} ({walkerSpeed.toFixed(1)})
                    </Label>
                    <Slider
                      id={`num-${input.name}`}
                      className="mt-2"
                      min={input.min}
                      max={input.max}
                      step={input.step}
                      value={[walkerSpeed]}
                      aria-label={`${input.label} ${walkerSpeed.toFixed(1)}`}
                      onValueChange={(v) => {
                        void unlockAudio()
                        setWalkerSpeed(Array.isArray(v) ? (v[0] ?? input.default) : v)
                      }}
                    />
                  </div>
                ))}
                <Separator />
                <div className="flex flex-wrap gap-2">
                  {rig.triggers.map((t) => (
                    <Button key={t.name} type="button" size="sm" variant="secondary" onClick={() => fire(t.name)}>
                      {t.label}
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Sound buses</CardTitle>
              <CardDescription>sfx · music · ui</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {BUS_NAMES.map((bus) => (
                <div key={bus} className="flex items-center justify-between gap-2">
                  <span className="text-sm capitalize">{bus}</span>
                  <Switch
                    checked={busMuted[bus] ?? false}
                    onCheckedChange={() => {
                      void unlockAudio()
                      if (!playerEl) return
                      const next = playerEl.toggleBus(bus)
                      if (next !== null) {
                        setBusMuted((prev) => ({ ...prev, [bus]: next }))
                      }
                    }}
                    aria-label={`Toggle mute ${bus}`}
                  />
                </div>
              ))}
              {!audioUnlocked && (
                <p className="text-xs text-muted-foreground">
                  Tap Unlock audio or any control — audio needs a user gesture.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Animations in file</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">{rig.animations.join(", ") || "—"}</p>
            </CardContent>
          </Card>
        </aside>
      </main>
    </div>
  )
}