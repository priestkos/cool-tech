import { useCallback, useMemo, useState } from 'react'
import { CodeInspector } from '@/components/CodeInspector'
import { GelatinViewport } from '@/components/GelatinViewport'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import {
  backendLabel,
  displacementModeLabel,
  fixedBackendFailureMessage,
  suggestFallbackAfterFailure,
  webGpuAvailable,
  type ViewerBackend,
} from '@/lib/backend'
import {
  DEFAULT_CONSTRAINT_TOGGLES,
  type ConstraintToggleState,
} from '@/lib/constraints-lab'
import type {
  CompiledInspectorSnapshot,
  LabPage,
  MaterialPresetId,
  RendererPreference,
  ScenePresetId,
} from '@/lib/lab-types'
import { MATERIAL_PRESET_META, defaultUniformValues } from '@/lib/material-presets'
import { constraintLayoutSummary } from '@/lib/scene-builders'

const base = import.meta.env.BASE_URL

function currentPage(): LabPage {
  if (typeof document === 'undefined') return 'home'
  return document.documentElement.dataset.page === 'field' ? 'field' : 'home'
}

const SCENE_OPTIONS: { id: ScenePresetId; label: string }[] = [
  { id: 'water', label: 'Water / waves' },
  { id: 'studio', label: 'Studio primitives' },
  { id: 'terrain', label: 'Displaced terrain' },
  { id: 'constraints', label: 'Spatial constraints' },
]

const BACKENDS: RendererPreference[] = ['webgpu', 'webgl2', 'software']

export default function App() {
  const page = currentPage()
  const gpuOk = useMemo(() => webGpuAvailable(), [])

  const [scenePreset, setScenePreset] = useState<ScenePresetId>(
    page === 'field' ? 'water' : 'water',
  )
  const [materialPreset, setMaterialPreset] = useState<MaterialPresetId>('water-waves')
  const [uniformValues, setUniformValues] = useState<Record<string, number>>(() =>
    defaultUniformValues('water-waves'),
  )
  const [displacementOn, setDisplacementOn] = useState(true)
  const [backendPreference, setBackendPreference] = useState<RendererPreference>('webgpu')
  const [activeBackend, setActiveBackend] = useState<ViewerBackend | 'failed' | null>(null)
  const [mountError, setMountError] = useState<string | null>(null)
  const [inspector, setInspector] = useState<CompiledInspectorSnapshot | null>(null)
  const [constraintToggles, setConstraintToggles] =
    useState<ConstraintToggleState>(DEFAULT_CONSTRAINT_TOGGLES)
  const [captureNonce, setCaptureNonce] = useState(0)
  const [lastCapture, setLastCapture] = useState<{ backend: string; reason?: string } | null>(
    null,
  )

  const constraintSummary = useMemo(
    () => (scenePreset === 'constraints' ? constraintLayoutSummary(constraintToggles) : null),
    [constraintToggles, scenePreset],
  )

  const handleBackendActive = useCallback((b: ViewerBackend | 'failed') => {
    setActiveBackend(b)
    if (b !== 'failed') setMountError(null)
  }, [])

  const handleMountError = useCallback((message: string) => {
    setMountError(message)
  }, [])

  const handleInspectorSnapshot = useCallback((snap: CompiledInspectorSnapshot) => {
    setInspector(snap)
  }, [])

  const handleCaptureResult = useCallback((info: { backend: string; reason?: string }) => {
    setLastCapture(info)
  }, [])

  const onMaterialPresetChange = useCallback((id: MaterialPresetId) => {
    setMaterialPreset(id)
    setUniformValues(defaultUniformValues(id))
  }, [])

  const onSceneChange = useCallback(
    (id: ScenePresetId) => {
      setScenePreset(id)
      if (id === 'water') onMaterialPresetChange('water-waves')
      if (id === 'terrain') onMaterialPresetChange('terrain-fbm')
      if (id === 'studio' || id === 'constraints') onMaterialPresetChange('studio-proc')
    },
    [onMaterialPresetChange],
  )

  const materialMeta = MATERIAL_PRESET_META[materialPreset]
  const displacementLabel = displacementModeLabel(
    activeBackend === 'failed' ? null : activeBackend,
    displacementOn,
    displacementOn &&
      materialMeta.supportsVertexDisplacement &&
      (activeBackend === 'webgl2' || activeBackend === 'software'),
  )

  const fieldHref = `${base}field/index.html`

  return (
    <div
      className="min-h-dvh bg-background text-foreground overflow-x-hidden"
      data-testid="lab-shell"
    >
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 p-3 sm:p-4">
        <header className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
              {page === 'field' ? 'Gelatin Field Lab' : 'Gelatin Engine Lab'}
            </h1>
            <p className="text-sm text-muted-foreground max-w-2xl">
              Real <code className="text-xs">@gelatin/engine@1.7.3</code> field graphs, multi-backend
              viewer, CPU displacement fallback, and constraint solver toggles.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge data-testid="backend-label">
              Active: {activeBackend === 'failed' ? '—' : (activeBackend ?? '…')}
            </Badge>
            <Badge variant="outline">{displacementLabel}</Badge>
            {page === 'home' ? (
              <a
                href={fieldHref}
                className="text-sm underline underline-offset-4"
                data-testid="field-link"
              >
                Open /field
              </a>
            ) : (
              <a href={base} className="text-sm underline underline-offset-4">
                Back to home
              </a>
            )}
          </div>
        </header>

        {mountError ? (
          <Card className="border-destructive/50 bg-destructive/5">
            <CardContent className="pt-4 text-sm">
              {fixedBackendFailureMessage(backendPreference)}
              <span className="block text-muted-foreground mt-1">{mountError}</span>
            </CardContent>
          </Card>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)]">
          <div className="flex flex-col gap-4 min-w-0">
            <GelatinViewport
              scenePreset={scenePreset}
              materialPreset={materialPreset}
              uniformValues={uniformValues}
              displacementOn={displacementOn}
              backendPreference={backendPreference}
              constraintToggles={constraintToggles}
              onBackendActive={handleBackendActive}
              onInspectorSnapshot={handleInspectorSnapshot}
              onMountError={handleMountError}
              captureNonce={captureNonce}
              onCaptureResult={handleCaptureResult}
            />

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Renderer</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {BACKENDS.map((b) => (
                  <Button
                    key={b}
                    type="button"
                    variant={backendPreference === b ? 'default' : 'outline'}
                    size="sm"
                    disabled={b === 'webgpu' && !gpuOk}
                    data-testid={`backend-${b}`}
                    onClick={() => {
                      setMountError(null)
                      setBackendPreference(b)
                    }}
                  >
                    {backendLabel(b)}
                  </Button>
                ))}
                {!gpuOk ? (
                  <p className="w-full text-xs text-muted-foreground">
                    WebGPU unavailable in this browser (
                    <code>navigator.gpu</code> missing). Use WebGL 2 or software.
                  </p>
                ) : null}
                {activeBackend === 'failed' && suggestFallbackAfterFailure(backendPreference) ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setBackendPreference(suggestFallbackAfterFailure(backendPreference)!)
                    }
                  >
                    Try {backendLabel(suggestFallbackAfterFailure(backendPreference)!)}
                  </Button>
                ) : null}
              </CardContent>
            </Card>

            {scenePreset === 'constraints' ? (
              <Card data-testid="constraints-panel">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Spatial constraints</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {(
                    [
                      ['ground', 'Ground (floor)'],
                      ['stack', 'On / stack'],
                      ['clearance', 'Clearance & avoid'],
                      ['align', 'Align axes'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key} className="flex items-center justify-between gap-2">
                      <Label>{label}</Label>
                      <Switch
                        checked={constraintToggles[key]}
                        data-testid={`constraint-${key}`}
                        onCheckedChange={(checked) =>
                          setConstraintToggles((prev) => ({ ...prev, [key]: checked }))
                        }
                      />
                    </div>
                  ))}
                  <ScrollArea className="h-32 rounded border p-2 text-xs font-mono">
                    {constraintSummary
                      ? JSON.stringify(
                          {
                            errors: constraintSummary.errors.length,
                            warnings: constraintSummary.warnings.length,
                            positions: constraintSummary.nodes.map((n) => ({
                              id: n.id,
                              pos: n.pos,
                            })),
                          },
                          null,
                          2,
                        )
                      : '—'}
                  </ScrollArea>
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
                <CardTitle className="text-base">Compiled inspector</CardTitle>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="export-png"
                  onClick={() => setCaptureNonce((n) => n + 1)}
                >
                  Export PNG
                </Button>
              </CardHeader>
              <CardContent className="overflow-visible">
                {lastCapture ? (
                  <p className="text-xs text-muted-foreground mb-2" data-testid="capture-meta">
                    Last capture backend: {lastCapture.backend}
                    {lastCapture.reason ? ` (reason: ${lastCapture.reason})` : ''}
                  </p>
                ) : null}
                <CodeInspector snapshot={inspector} />
              </CardContent>
            </Card>
          </div>

          <aside className="flex flex-col gap-4 min-w-0">
            {page === 'home' ? (
              <Card className="overflow-visible">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Scene preset</CardTitle>
                </CardHeader>
                <CardContent className="pb-4">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {SCENE_OPTIONS.map((s) => (
                      <Button
                        key={s.id}
                        type="button"
                        size="sm"
                        variant={scenePreset === s.id ? 'default' : 'outline'}
                        className="h-auto min-h-9 py-2 whitespace-normal text-left leading-snug"
                        data-testid={`scene-${s.id}`}
                        onClick={() => onSceneChange(s.id)}
                      >
                        {s.label}
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Field material</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(MATERIAL_PRESET_META) as MaterialPresetId[]).map((id) => (
                    <Button
                      key={id}
                      type="button"
                      size="sm"
                      variant={materialPreset === id ? 'default' : 'outline'}
                      data-testid={`material-${id}`}
                      onClick={() => onMaterialPresetChange(id)}
                    >
                      {MATERIAL_PRESET_META[id].label}
                    </Button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">{materialMeta.description}</p>
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="displacement">Vertex displacement</Label>
                  <Switch
                    id="displacement"
                    checked={displacementOn}
                    onCheckedChange={setDisplacementOn}
                    disabled={!materialMeta.supportsVertexDisplacement}
                    data-testid="displacement-toggle"
                  />
                </div>
                {materialMeta.uniforms.map((u) => (
                  <div key={u.name} className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <Label>{u.label}</Label>
                      <span data-testid={`uniform-value-${u.name}`}>
                        {(uniformValues[u.name] ?? u.defaultValue).toFixed(2)}
                      </span>
                    </div>
                    <Slider
                      data-testid={`uniform-${u.name}`}
                      min={u.min}
                      max={u.max}
                      step={u.step}
                      value={[uniformValues[u.name] ?? u.defaultValue]}
                      onValueChange={(vals) => {
                        const v = Array.isArray(vals) ? vals[0] : vals
                        setUniformValues((prev) => ({ ...prev, [u.name]: v }))
                      }}
                    />
                  </div>
                ))}
              </CardContent>
            </Card>

          </aside>
        </div>

        <p className="text-xs text-muted-foreground" data-testid="gelatin-ready">
          Engine lab ready — edit uniforms to recompile inspector output via{' '}
          <code>defineMaterial</code>.
        </p>
      </div>
    </div>
  )
}