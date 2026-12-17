import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { MeadowViewport } from '@/components/MeadowViewport'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  BIOME_KEYS,
  BIOME_LABELS,
  CROP_KEYS,
  CROP_LABELS,
  GRASS_STYLE_KEYS,
  type MeadowLabState,
  backendLabel,
  defaultMeadowLabState,
  lodLabel,
  parseSeedInput,
  patchMeadowLabState,
} from '@/lib/meadow-lab-state'
import { probeGpuCapability } from '@/lib/gpu-capability'
import { cn } from '@/lib/utils'

const base = import.meta.env.BASE_URL

const selectClass =
  'border-input bg-background ring-offset-background flex h-9 w-full rounded-md border px-3 py-1 text-sm shadow-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'

function sliderValue(v: number | readonly number[]): number {
  if (typeof v === 'number') return v
  const first = v[0]
  return typeof first === 'number' ? first : 0
}

export default function App() {
  const gpu = useMemo(() => probeGpuCapability(), [])
  const [state, setState] = useState<MeadowLabState>(() => defaultMeadowLabState())
  const [backendActive, setBackendActive] = useState('…')
  const [instances, setInstances] = useState(0)
  const [triangles, setTriangles] = useState(0)
  const [rolling, setRolling] = useState(false)
  const [forceWebGL, setForceWebGL] = useState(false)
  const [fatal, setFatal] = useState<string | null>(null)

  const patch = useCallback((partial: Partial<MeadowLabState>) => {
    setState((prev) => patchMeadowLabState(prev, partial))
  }, [])

  const handleBackend = useCallback((label: string) => setBackendActive(label), [])
  const handleStats = useCallback(
    ({ instances: i, triangles: t }: { instances: number; triangles: number }) => {
      setInstances(i)
      setTriangles(t)
    },
    [],
  )
  const handleError = useCallback((message: string) => setFatal(message), [])

  if (!gpu.ok) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-lg items-center p-6">
        <p className="text-base leading-relaxed text-muted-foreground">{gpu.message}</p>
      </main>
    )
  }

  return (
    <main
      className="mx-auto grid min-h-dvh w-full max-w-[1440px] gap-4 p-3 md:grid-cols-[minmax(0,1fr)_340px] md:p-4"
      data-testid="lab-shell"
    >
      <section className="flex min-h-[50dvh] flex-col gap-2">
        <MotionHud backend={backendActive} instances={instances} triangles={triangles} />
        {fatal ? (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
            {fatal}
          </p>
        ) : null}
        <MeadowViewport
          state={state}
          forceWebGL={forceWebGL}
          rollingBall={rolling}
          onBackend={handleBackend}
          onStats={handleStats}
          onError={handleError}
        />
        <p className="text-xs text-muted-foreground">
          Drag on the meadow to roll the ball through the plants. Base path:{' '}
          <code>{base}</code>
        </p>
      </section>

      <Card className="h-fit md:sticky md:top-4" data-testid="control-panel">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Meadow Lab</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Tabs
            value={state.collection}
            onValueChange={(v) =>
              patch({ collection: v as MeadowLabState['collection'] })
            }
          >
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="biome">Biomes</TabsTrigger>
              <TabsTrigger value="crop">Crops</TabsTrigger>
              <TabsTrigger value="grass">Grass</TabsTrigger>
            </TabsList>
            <TabsContent value="biome" className="mt-3">
              <Label htmlFor="biome-select">Habitat</Label>
              <select
                id="biome-select"
                data-testid="biome-select"
                className={cn(selectClass, 'mt-1')}
                value={state.biome}
                onChange={(e) => patch({ biome: e.target.value as MeadowLabState['biome'] })}
              >
                {BIOME_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {BIOME_LABELS[key]}
                  </option>
                ))}
              </select>
            </TabsContent>
            <TabsContent value="crop" className="mt-3">
              <Label htmlFor="crop-select">Crop</Label>
              <select
                id="crop-select"
                data-testid="crop-select"
                className={cn(selectClass, 'mt-1')}
                value={state.crop}
                onChange={(e) => patch({ crop: e.target.value as MeadowLabState['crop'] })}
              >
                {CROP_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {CROP_LABELS[key]}
                  </option>
                ))}
              </select>
            </TabsContent>
            <TabsContent value="grass" className="mt-3">
              <Label htmlFor="grass-select">Grass style</Label>
              <select
                id="grass-select"
                data-testid="grass-select"
                className={cn(selectClass, 'mt-1')}
                value={state.grassStyle}
                onChange={(e) =>
                  patch({ grassStyle: e.target.value as MeadowLabState['grassStyle'] })
                }
              >
                {GRASS_STYLE_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {key}
                  </option>
                ))}
              </select>
            </TabsContent>
          </Tabs>

          <PersistenceControls state={state} patch={patch} />

          <FieldRow label="LOD view">
            <select
              data-testid="lod-select"
              className={selectClass}
              value={state.lod}
              onChange={(e) => patch({ lod: e.target.value as MeadowLabState['lod'] })}
            >
              {(['near', 'design', 'far'] as const).map((lod) => (
                <option key={lod} value={lod}>
                  {lodLabel(lod)}
                </option>
              ))}
            </select>
          </FieldRow>

          <div className="flex items-center justify-between gap-2">
            <div>
              <Label>Render backend</Label>
              <p className="text-xs text-muted-foreground">Active: {backendActive}</p>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="backend-toggle" className="text-xs">
                {forceWebGL ? backendLabel('webgl2') : backendLabel('webgpu')}
              </Label>
              <Switch
                id="backend-toggle"
                data-testid="backend-toggle"
                checked={forceWebGL}
                onCheckedChange={setForceWebGL}
              />
            </div>
          </div>

          <MotionControls
            rolling={rolling}
            setRolling={setRolling}
            windStrength={state.windStrength}
            windBearing={state.windBearingDeg}
            onWind={(windStrength, windBearingDeg) => patch({ windStrength, windBearingDeg })}
          />
        </CardContent>
      </Card>
    </main>
  )
}

function MotionHud({
  backend,
  instances,
  triangles,
}: {
  backend: string
  instances: number
  triangles: number
}) {
  return (
    <div className="flex flex-wrap gap-2" data-testid="stats-hud">
      <Badge variant="secondary">{backend}</Badge>
      <Badge variant="outline" data-testid="instance-count">
        {instances.toLocaleString()} instances
      </Badge>
      <Badge variant="outline" data-testid="triangle-count">
        {triangles.toLocaleString()} △ ({(triangles / 1e6).toFixed(2)} M)
      </Badge>
    </div>
  )
}

function FieldRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1">{children}</div>
    </div>
  )
}

function PersistenceControls({
  state,
  patch,
}: {
  state: MeadowLabState
  patch: (p: Partial<MeadowLabState>) => void
}) {
  return (
    <>
      <div>
        <Label htmlFor="seed-input">Seed {state.seed}</Label>
        <Slider
          id="seed-input"
          data-testid="seed-slider"
          min={0}
          max={999}
          step={1}
          value={[state.seed % 1000]}
          onValueChange={(v) => patch({ seed: parseSeedInput(sliderValue(v)) })}
          className="mt-2"
        />
      </div>
      <div>
        <Label>Density {state.density}%</Label>
        <Slider
          data-testid="density-slider"
          min={0}
          max={100}
          step={1}
          value={[state.density]}
          onValueChange={(v) => patch({ density: sliderValue(v) })}
          className="mt-2"
        />
      </div>
    </>
  )
}

function MotionControls({
  rolling,
  setRolling,
  windStrength,
  windBearing,
  onWind,
}: {
  rolling: boolean
  setRolling: (v: boolean) => void
  windStrength: number
  windBearing: number
  onWind: (strength: number, bearing: number) => void
}) {
  return (
    <>
      <div>
        <Label>
          Wind {windStrength}% · {windBearing}°
        </Label>
        <Slider
          data-testid="wind-slider"
          min={0}
          max={100}
          value={[windStrength]}
          onValueChange={(v) => onWind(sliderValue(v), windBearing)}
          className="mt-2"
        />
        <Slider
          data-testid="bearing-slider"
          min={0}
          max={359}
          value={[windBearing]}
          onValueChange={(v) => onWind(windStrength, sliderValue(v))}
          className="mt-2"
        />
      </div>
      <Button
        type="button"
        variant={rolling ? 'default' : 'secondary'}
        data-testid="roll-ball"
        onClick={() => setRolling(!rolling)}
      >
        {rolling ? 'Stop rolling ball' : 'Roll ball across meadow'}
      </Button>
    </>
  )
}