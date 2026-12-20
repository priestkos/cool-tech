import { useCallback, useMemo, useRef, useState } from 'react'
import { StormViewport } from '@/components/StormViewport'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import {
  DEFAULT_STORM_FRONT_DURATION,
  SEASON_KEYS,
  SEASON_LABELS,
  type StormLabControls,
  type WetnessReadout,
  defaultStormLabControls,
  stormFrontProgressFromSeconds,
} from '@/lib/storm-lab-state'
import { probeGpuCapability } from '@/lib/gpu-capability'
const base = import.meta.env.BASE_URL

export default function App() {
  const gpu = useMemo(() => probeGpuCapability(), [])
  const [controls, setControls] = useState<StormLabControls>(() => defaultStormLabControls())
  const [backend, setBackend] = useState('…')
  const [readout, setReadout] = useState<WetnessReadout | null>(null)
  const [forceWebGL, setForceWebGL] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('webgl'),
  )
  const [audioOn, setAudioOn] = useState(false)
  const [lightningNonce, setLightningNonce] = useState(0)
  const [thunderDelay, setThunderDelay] = useState<number | null>(null)
  const [valleyStatus, setValleyStatus] = useState<'starting' | 'live' | 'lost'>('starting')
  const [fatal, setFatal] = useState<string | null>(null)
  const contextLossCount = useRef(0)

  const handleReady = useCallback(() => {
    setValleyStatus('live')
  }, [])

  const handleContextLoss = useCallback(() => {
    contextLossCount.current += 1
    setValleyStatus('lost')
    if (typeof document !== 'undefined') {
      document.body.dataset.webglContextLossCount = String(contextLossCount.current)
    }
  }, [])

  const handleContextRestored = useCallback(() => {
    setValleyStatus('live')
  }, [])

  const handleReadout = useCallback((r: WetnessReadout) => {
    setReadout(r)
    setValleyStatus((status) => (status === 'lost' ? 'live' : status))
  }, [])

  const handleThunder = useCallback(({ expectedDelay }: { expectedDelay: number }) => {
    setThunderDelay(expectedDelay)
    const ms = Math.max(2800, expectedDelay * 1000 + 1200)
    window.setTimeout(() => {
      setThunderDelay((current) => (current === expectedDelay ? null : current))
    }, ms)
  }, [])

  const patch = useCallback((partial: Partial<StormLabControls>) => {
    setControls((prev) => {
      const next = { ...prev, ...partial }
      if (partial.season) {
        next.snowMode = partial.season === 'winter'
        next.stormFrontAutoplay = false
        next.stormFrontActive = false
        if (partial.season === 'winter') next.precipPercent = Math.max(next.precipPercent, 55)
      }
      return next
    })
  }, [])

  const frontProgress = stormFrontProgressFromSeconds(
    controls.stormFrontSeconds,
    DEFAULT_STORM_FRONT_DURATION,
  )

  if (!gpu.ok) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-lg items-center p-6">
        <p className="text-base leading-relaxed text-muted-foreground">{gpu.message}</p>
      </main>
    )
  }

  return (
    <main
      className="mx-auto grid min-h-dvh w-full max-w-[1440px] gap-4 p-3 md:grid-cols-[minmax(0,1fr)_360px] md:p-4"
      data-testid="lab-shell"
    >
      <section className="flex min-h-[50dvh] flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" data-testid="backend-label">
            {backend}
          </Badge>
          {valleyStatus === 'live' ? (
            <Badge variant="outline" data-testid="storm-ready">
              Valley live
            </Badge>
          ) : valleyStatus === 'lost' ? (
            <Badge variant="destructive" data-testid="valley-lost">
              Valley lost
            </Badge>
          ) : (
            <Badge variant="outline">Starting…</Badge>
          )}
          {thunderDelay != null ? (
            <Badge data-testid="thunder-delay">
              Thunder ~{thunderDelay.toFixed(2)}s
            </Badge>
          ) : null}
        </div>
        {fatal ? (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
            {fatal}
          </p>
        ) : null}
        <StormViewport
          controls={controls}
          forceWebGL={forceWebGL}
          audioEnabled={audioOn}
          lightningNonce={lightningNonce}
          onBackend={setBackend}
          onReadout={handleReadout}
          onThunder={handleThunder}
          onError={setFatal}
          onReady={handleReady}
          onContextLoss={handleContextLoss}
          onContextRestored={handleContextRestored}
        />
        <p className="text-xs text-muted-foreground">
          Real AllWeatherJS storm front, precipitation, lightning, and runoff. Base:{' '}
          <code>{base}</code>
        </p>
      </section>

      <Card className="h-fit md:sticky md:top-4" data-testid="control-panel">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Storm Lab</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="force-webgl">Force WebGL 2</Label>
            <Switch
              id="force-webgl"
              data-testid="backend-toggle"
              checked={forceWebGL}
              onCheckedChange={setForceWebGL}
            />
          </div>

          <div>
            <Label>Season</Label>
            <div className="mt-2 grid grid-cols-2 gap-2" role="group" aria-label="Season">
              {SEASON_KEYS.map((key) => (
                <Button
                  key={key}
                  type="button"
                  size="sm"
                  variant={controls.season === key ? 'default' : 'outline'}
                  data-testid={`season-${key}`}
                  onClick={() => patch({ season: key })}
                >
                  {SEASON_LABELS[key]}
                </Button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-sm">
              <Label htmlFor="wind-slider">Wind</Label>
              <span data-testid="wind-value">{controls.windMps.toFixed(1)} m/s</span>
            </div>
            <Slider
              id="wind-slider"
              data-testid="wind-slider"
              className="mt-2"
              min={0}
              max={36}
              step={0.1}
              value={[controls.windMps]}
              onValueChange={(vals) => {
                const v = Array.isArray(vals) ? vals[0] : vals
                patch({ windMps: v })
              }}
            />
          </div>

          <div>
            <div className="flex justify-between text-sm">
              <Label htmlFor="precip-slider">
                {controls.snowMode ? 'Snow' : 'Rain'} amount
              </Label>
              <span data-testid="precip-value">{controls.precipPercent}%</span>
            </div>
            <Slider
              id="precip-slider"
              data-testid="precip-slider"
              className="mt-2"
              min={0}
              max={100}
              step={1}
              value={[controls.precipPercent]}
              onValueChange={(vals) => {
                const v = Array.isArray(vals) ? vals[0] : vals
                patch({ precipPercent: v })
              }}
            />
          </div>

          <div>
            <div className="flex justify-between text-sm">
              <Label htmlFor="front-slider">Storm-front timeline</Label>
              <span data-testid="front-progress">
                {(frontProgress.progress * 100).toFixed(0)}%
              </span>
            </div>
            <Slider
              id="front-slider"
              data-testid="front-slider"
              className="mt-2"
              min={0}
              max={DEFAULT_STORM_FRONT_DURATION}
              step={0.05}
              value={[controls.stormFrontSeconds]}
              onValueChange={(vals) => {
                const v = Array.isArray(vals) ? vals[0] : vals
                patch({ stormFrontSeconds: v, stormFrontActive: true, stormFrontAutoplay: false })
              }}
            />
            <Button
              type="button"
              className="mt-2 w-full"
              variant="secondary"
              data-testid="play-front"
              onClick={() => {
                patch({
                  stormFrontActive: true,
                  stormFrontSeconds: 0,
                  stormFrontAutoplay: true,
                })
              }}
            >
              Play 30s storm front
            </Button>
          </div>

          <div className="flex flex-col gap-2">
            <Button
              type="button"
              data-testid="enable-audio"
              onClick={() => setAudioOn(true)}
              disabled={audioOn}
            >
              {audioOn ? 'Audio enabled' : 'Enable spatial audio'}
            </Button>
            <Button
              type="button"
              variant="destructive"
              data-testid="strike-lightning"
              onClick={() => {
                if (!audioOn) setAudioOn(true)
                setLightningNonce((n) => n + 1)
              }}
            >
              Trigger branching lightning
            </Button>
          </div>

          <Card className="bg-muted/40">
            <CardHeader className="py-3">
              <CardTitle className="text-sm">Wetness & runoff</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 pb-3 text-xs font-mono" data-testid="wetness-readout">
              {readout ? (
                <>
                  <p>Wetness: {readout.wetness.toFixed(3)}</p>
                  <p>Leaf water: {readout.leafWater.toFixed(3)}</p>
                  <p>Fabric: {readout.fabric.toFixed(3)}</p>
                  <p>Snow cover: {readout.snowCover.toFixed(3)}</p>
                  <p>Rain-skin wet: {readout.rainSkinWet.toFixed(3)}</p>
                  <p>Runoff drops (probe leaf): {readout.runoffDrops}</p>
                </>
              ) : (
                <p className="text-muted-foreground">Waiting for simulation…</p>
              )}
            </CardContent>
          </Card>
        </CardContent>
      </Card>
    </main>
  )
}