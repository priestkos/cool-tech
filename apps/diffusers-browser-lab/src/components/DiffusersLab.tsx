import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import {
  defaultCheckpointId,
  listTextToImageCheckpoints,
  lorasForPipeline,
  type LoraPreset,
} from '@/lib/checkpoints'
import {
  checkModelAvailability,
  createPipeline,
  disposePipeline,
  runGeneration,
  type PipeInstance,
} from '@/lib/diffusion-runtime'
import { createGalleryDb, type GalleryEntry, type GalleryDb } from '@/lib/gallery-store'
import {
  averageStepMs,
  createGenerationTimingState,
  elapsedMs,
  type GenerationTimingState,
} from '@/lib/generation-timing'
import { createLoadProgressState, downloadPercent, reduceLoadProgress, type LoadProgressState } from '@/lib/load-progress'
import { paramsFromCheckpoint, validateParams, type GenerationParams } from '@/lib/params'
import {
  formatAdapterDisplayName,
  formatAvailabilityForDisplay,
  formatLimitsSummary,
  formatWebGpuSummary,
  probeWebGpu,
  type ModelAvailabilityState,
  type WebGpuDiagnosticState,
} from '@/lib/webgpu-diagnostics'

const PRESET_PROMPTS = [
  {
    label: 'Kyoto alley',
    prompt: 'A lantern-lit alley in Kyoto after rain, reflections, 35mm photo',
  },
  {
    label: 'Icy bonsai',
    prompt: 'An icy bonsai tree in a misty forest, snowy mountains beyond, photorealistic',
  },
  {
    label: 'Rocket icon',
    prompt: 'Flat vector icon of a rocket leaving a planet, teal and coral palette',
  },
] as const

export function DiffusersLab() {
  const checkpoints = useMemo(() => listTextToImageCheckpoints(), [])
  const [modelId, setModelId] = useState(defaultCheckpointId())
  const meta = useMemo(
    () => checkpoints.find((c) => c.id === modelId) ?? checkpoints[0],
    [checkpoints, modelId],
  )
  const [params, setParams] = useState<GenerationParams>(() => paramsFromCheckpoint(meta))
  const [loraId, setLoraId] = useState<string>('none')
  const [hfToken, setHfToken] = useState('')
  const [webGpu, setWebGpu] = useState<WebGpuDiagnosticState | null>(null)
  const [availability, setAvailability] = useState<ModelAvailabilityState | null>(null)
  const [loadProgress, setLoadProgress] = useState<LoadProgressState>(createLoadProgressState())
  const [timing, setTiming] = useState<GenerationTimingState>(createGenerationTimingState())
  const [status, setStatus] = useState('Ready — weights load only after Load or Generate.')
  const [pipe, setPipe] = useState<PipeInstance | null>(null)
  const [busy, setBusy] = useState(false)
  const [gallery, setGallery] = useState<GalleryEntry[]>([])
  const galleryDb = useRef<GalleryDb>(createGalleryDb())
  const abortRef = useRef<AbortController | null>(null)

  const loras = useMemo(() => lorasForPipeline(meta.pipeline), [meta.pipeline])
  const selectedLora: LoraPreset | null = loraId === 'none' ? null : (loras.find((l) => l.id === loraId) ?? null)

  const refreshGallery = useCallback(async () => {
    setGallery(await galleryDb.current.list())
  }, [])

  useEffect(() => {
    void (async () => {
      const gpu = await probeWebGpu()
      setWebGpu(gpu)
      await refreshGallery()
    })()
  }, [refreshGallery])

  useEffect(() => {
    setParams((prev) => ({
      ...paramsFromCheckpoint(meta, prev),
      prompt: prev.prompt,
      seed: prev.seed,
    }))
    setLoraId('none')
  }, [meta])

  const runAvailabilityCheck = useCallback(async (id: string) => {
    setStatus('Checking checkpoint availability…')
    const result = await checkModelAvailability(id)
    const state: ModelAvailabilityState = {
      modelId: id,
      ok: result.ok,
      reason: result.reason ?? null,
      checkedAt: new Date().toISOString(),
    }
    setAvailability(state)
    setStatus(formatAvailabilityForDisplay(state))
    return state
  }, [])

  useEffect(() => {
    void runAvailabilityCheck(modelId)
  }, [modelId, runAvailabilityCheck])

  const validation = useMemo(() => validateParams(params, meta), [params, meta])

  const cancelActive = () => {
    abortRef.current?.abort()
    abortRef.current = null
  }

  const handleDispose = async () => {
    cancelActive()
    setBusy(true)
    try {
      await disposePipeline(pipe)
      setPipe(null)
      setStatus('GPU memory released (pipeline disposed).')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Dispose failed')
    } finally {
      setBusy(false)
    }
  }

  const ensurePipeline = async (signal: AbortSignal) => {
    if (pipe) return pipe
    setLoadProgress(createLoadProgressState())
    setStatus('Loading pipeline weights…')
    const token = meta.id.includes('ideogram') && hfToken.trim() ? hfToken.trim() : null
    const next = await createPipeline(modelId, meta, token, signal, (event) => {
      setLoadProgress((s) => reduceLoadProgress(s, event))
    })
    setPipe(next)
    setStatus('Pipeline loaded — ready to generate.')
    return next
  }

  const handleLoad = async () => {
    if (busy) return
    if (!availability?.ok) {
      setStatus(availability?.reason ?? 'Checkpoint not available on this device')
      return
    }
    cancelActive()
    const ac = new AbortController()
    abortRef.current = ac
    setBusy(true)
    try {
      await ensurePipeline(ac.signal)
    } catch (err) {
      if (ac.signal.aborted) setStatus('Load cancelled.')
      else setStatus(err instanceof Error ? err.message : 'Load failed')
    } finally {
      setBusy(false)
      abortRef.current = null
    }
  }

  const handleGenerate = async () => {
    if (busy) return
    const { params: safe, warnings } = validation
    if (!safe.prompt) {
      setStatus('Enter a prompt first.')
      return
    }
    if (!availability?.ok) {
      setStatus(availability?.reason ?? 'Checkpoint not available')
      return
    }
  cancelActive()
    const ac = new AbortController()
    abortRef.current = ac
    setBusy(true)
    setTiming(createGenerationTimingState())
    try {
      const activePipe = await ensurePipeline(ac.signal)
      setStatus(warnings.length ? warnings.join(' · ') : 'Generating…')
      const { png, timing: doneTiming } = await runGeneration(
        activePipe,
        meta,
        safe,
        ac.signal,
        {
          onTiming: setTiming,
          onStatus: setStatus,
        },
        selectedLora,
      )
      await galleryDb.current.put({
        modelId,
        prompt: safe.prompt,
        seed: safe.seed,
        width: safe.width,
        height: safe.height,
        steps: selectedLora?.steps ?? safe.steps,
        guidance: safe.guidance,
        timingMs: elapsedMs(doneTiming),
        png,
      })
      await refreshGallery()
      setStatus(`Done in ${elapsedMs(doneTiming) ?? '?'} ms`)
    } catch (err) {
      if (ac.signal.aborted) setStatus('Generation cancelled.')
      else setStatus(err instanceof Error ? err.message : 'Generation failed')
    } finally {
      setBusy(false)
      abortRef.current = null
    }
  }

  const baseUrl = import.meta.env.BASE_URL

  return (
    <div className="min-h-screen bg-background text-foreground" data-testid="lab-shell">
      <header className="border-b border-border/60 bg-card/40 px-4 py-4 md:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Diffusers.js Browser Lab</p>
            <h1 className="font-heading text-2xl font-semibold md:text-3xl">Local WebGPU diffusion workbench</h1>
            <p className="text-sm text-muted-foreground">
              Package <code className="text-xs">@huggingface/diffusers@0.0.1-preview.2</code> · base{' '}
              <code className="text-xs">{baseUrl}</code>
            </p>
          </div>
          <Badge variant="secondary" data-testid="webgpu-summary">
            {webGpu ? formatWebGpuSummary(webGpu) : 'Probing WebGPU…'}
          </Badge>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-4 px-4 py-6 md:grid-cols-[1.1fr_0.9fr] md:px-8">
        <div className="flex flex-col gap-4">
          <Card data-testid="diagnostics-card">
            <CardHeader>
              <CardTitle className="text-lg">WebGPU & availability</CardTitle>
              <CardDescription>
                Adapter limits and <code>DiffusionPipeline.checkAvailability</code>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <dl className="grid gap-1">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">navigator.gpu</dt>
                  <dd data-testid="has-gpu">{webGpu?.hasNavigatorGpu ? 'yes' : 'no'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Adapter</dt>
                  <dd className="text-right" data-testid="adapter-description">
                    {webGpu ? formatAdapterDisplayName(webGpu) : '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Limits</dt>
                  <dd className="text-right text-xs" data-testid="adapter-limits">
                    {webGpu ? formatLimitsSummary(webGpu.limits) : '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Features</dt>
                  <dd className="text-right" data-testid="adapter-features">
                    {webGpu?.features.join(', ') || '—'}
                  </dd>
                </div>
              </dl>
              {webGpu?.fallbackMessage ? (
                <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-900 dark:text-amber-100">
                  {webGpu.fallbackMessage}
                </p>
              ) : null}
              <Separator />
              <p data-testid="availability-status">{formatAvailabilityForDisplay(availability)}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="recheck-availability"
                onClick={() => void runAvailabilityCheck(modelId)}
                disabled={busy}
              >
                Re-run availability check
              </Button>
            </CardContent>
          </Card>

          <Card data-testid="workbench-card">
            <CardHeader>
              <CardTitle className="text-lg">Prompt workbench</CardTitle>
              <CardDescription>Explicit load — no multi-GB downloads on page load</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="checkpoint">Text-to-image checkpoint</Label>
                <Select value={modelId} onValueChange={(v) => v && setModelId(v)}>
                  <SelectTrigger id="checkpoint" data-testid="checkpoint-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {checkpoints.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.label} ({c.pipeline})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground" data-testid="checkpoint-meta">
                  {meta.footprintNote} · {meta.licenseNote} · default {meta.defaultSteps} steps @{' '}
                  {meta.defaultWidth}×{meta.defaultHeight}
                </p>
              </div>

              {loras.length > 0 ? (
                <div className="grid gap-2">
                  <Label htmlFor="lora">Fast LoRA (optional)</Label>
                  <Select value={loraId} onValueChange={(v) => v && setLoraId(v)}>
                    <SelectTrigger id="lora" data-testid="lora-select">
                      <SelectValue placeholder="No LoRA" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No LoRA</SelectItem>
                      {loras.map((l) => (
                        <SelectItem key={l.id} value={l.id}>
                          {l.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}

              {meta.id.includes('ideogram') ? (
                <div className="grid gap-2">
                  <Label htmlFor="hf-token">Hugging Face token (session only)</Label>
                  <Input
                    id="hf-token"
                    type="password"
                    autoComplete="off"
                    value={hfToken}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => setHfToken(e.target.value)}
                    data-testid="hf-token"
                  />
                </div>
              ) : null}

              <div className="grid gap-2">
                <Label htmlFor="prompt">Prompt</Label>
                <Textarea
                  id="prompt"
                  rows={4}
                  value={params.prompt}
                  onChange={(e: ChangeEvent<HTMLTextAreaElement>) =>
                    setParams((p) => ({ ...p, prompt: e.target.value }))
                  }
                  data-testid="prompt-input"
                />
                <div className="flex flex-wrap gap-2">
                  {PRESET_PROMPTS.map((preset) => (
                    <Button
                      key={preset.label}
                      type="button"
                      variant="secondary"
                      size="sm"
                      data-testid="preset-prompt"
                      onClick={() => setParams((p) => ({ ...p, prompt: preset.prompt }))}
                    >
                      {preset.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <div className="grid gap-1">
                  <Label htmlFor="seed">Seed</Label>
                  <Input
                    id="seed"
                    type="number"
                    value={params.seed}
                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                      setParams((p) => ({ ...p, seed: Number(e.target.value) }))
                    }
                    data-testid="seed-input"
                  />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor="width">Width</Label>
                  <Input
                    id="width"
                    type="number"
                    value={params.width}
                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                      setParams((p) => ({ ...p, width: Number(e.target.value) }))
                    }
                    data-testid="width-input"
                  />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor="height">Height</Label>
                  <Input
                    id="height"
                    type="number"
                    value={params.height}
                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                      setParams((p) => ({ ...p, height: Number(e.target.value) }))
                    }
                    data-testid="height-input"
                  />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor="steps">Steps</Label>
                  <Input
                    id="steps"
                    type="number"
                    value={selectedLora?.steps ?? params.steps}
                    disabled={Boolean(selectedLora)}
                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                      setParams((p) => ({ ...p, steps: Number(e.target.value) }))
                    }
                    data-testid="steps-input"
                  />
                </div>
              </div>

              {meta.supportsGuidance ? (
                <div className="grid gap-1 max-w-xs">
                  <Label htmlFor="guidance">Guidance</Label>
                  <Input
                    id="guidance"
                    type="number"
                    step="0.1"
                    value={params.guidance}
                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                      setParams((p) => ({ ...p, guidance: Number(e.target.value) }))
                    }
                    data-testid="guidance-input"
                  />
                </div>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={() => void handleLoad()} disabled={busy} data-testid="load-btn">
                  Load pipeline
                </Button>
                <Button type="button" onClick={() => void handleGenerate()} disabled={busy} data-testid="generate-btn">
                  Load & generate
                </Button>
                <Button type="button" variant="outline" onClick={cancelActive} disabled={!busy} data-testid="cancel-btn">
                  Cancel
                </Button>
                <Button type="button" variant="destructive" onClick={() => void handleDispose()} disabled={busy} data-testid="dispose-btn">
                  Dispose GPU
                </Button>
              </div>

              <p className="text-sm text-muted-foreground" data-testid="status-line">
                {status}
              </p>

              <ProgressPanel loadProgress={loadProgress} timing={timing} />
            </CardContent>
          </Card>
        </div>

        <GalleryPanel
          entries={gallery}
          onDelete={async (id) => {
            await galleryDb.current.delete(id)
            await refreshGallery()
          }}
          onApply={(entry) => {
            setModelId(entry.modelId)
            setParams({
              prompt: entry.prompt,
              seed: entry.seed,
              width: entry.width,
              height: entry.height,
              steps: entry.steps,
              guidance: entry.guidance,
            })
          }}
        />
      </main>
    </div>
  )
}

function ProgressPanel({ loadProgress, timing }: { loadProgress: LoadProgressState; timing: GenerationTimingState }) {
  const components = Object.values(loadProgress.byComponent)
  const elapsed = elapsedMs(timing)
  const avg = averageStepMs(timing)
  return (
    <div className="space-y-3 rounded-lg border border-border/60 bg-muted/30 p-3" data-testid="progress-panel">
      <p className="text-xs font-medium uppercase text-muted-foreground">Download & step timing</p>
      {components.length === 0 ? (
        <p className="text-xs text-muted-foreground">No weight downloads yet.</p>
      ) : (
        components.map((c) => {
          const pct = downloadPercent(c)
          return (
            <div key={c.component} className="space-y-1" data-testid="download-row">
              <div className="flex justify-between text-xs">
                <span>
                  {c.component} · {c.phase}
                </span>
                <span>{pct === null ? `${c.loaded} bytes` : `${pct}%`}</span>
              </div>
              {pct !== null ? <Progress value={pct} /> : null}
            </div>
          )
        })
      )}
      <div className="text-xs text-muted-foreground" data-testid="timing-summary">
        {timing.samples.length > 0
          ? `Last step ${timing.lastDenoiseMs ?? '?'} ms · avg ${avg ?? '?'} ms/step · elapsed ${elapsed ?? '?'} ms`
          : 'Denoise timings appear during generation.'}
      </div>
    </div>
  )
}

function GalleryPanel({
  entries,
  onDelete,
  onApply,
}: {
  entries: GalleryEntry[]
  onDelete: (id: string) => Promise<void>
  onApply: (entry: GalleryEntry) => void
}) {
  return (
    <Card className="flex min-h-[420px] flex-col" data-testid="gallery-card">
      <CardHeader>
        <CardTitle className="text-lg">Gallery</CardTitle>
        <CardDescription>Persisted in IndexedDB across reloads</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        {entries.length === 0 ? (
          <div
            className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border px-4 py-12 text-center text-sm text-muted-foreground"
            data-testid="gallery-empty"
          >
            No images yet. Load a checkpoint and generate to fill the gallery.
          </div>
        ) : (
          <ScrollArea className="h-[min(70vh,720px)] pr-2">
            <ul className="space-y-3">
              {entries.map((entry) => (
                <GalleryItem key={entry.id} entry={entry} onDelete={onDelete} onApply={onApply} />
              ))}
            </ul>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  )
}

function GalleryItem({
  entry,
  onDelete,
  onApply,
}: {
  entry: GalleryEntry
  onDelete: (id: string) => Promise<void>
  onApply: (entry: GalleryEntry) => void
}) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    const objectUrl = URL.createObjectURL(entry.png)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [entry.png])

  return (
    <li className="rounded-lg border border-border/70 bg-card p-3" data-testid="gallery-item">
      {url ? (
        <img src={url} alt="" className="mb-2 max-h-48 w-full rounded-md object-contain bg-muted" />
      ) : null}
      <p className="line-clamp-2 text-xs text-muted-foreground">{entry.prompt}</p>
      <p className="mt-1 text-xs">
        {entry.modelId} · seed {entry.seed} · {entry.width}×{entry.height} · {entry.steps} steps
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          data-testid="gallery-copy-settings"
          onClick={() => onApply(entry)}
        >
          Copy settings
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          data-testid="gallery-download"
          onClick={() => {
            const a = document.createElement('a')
            a.href = url ?? URL.createObjectURL(entry.png)
            a.download = `diffusers-lab-${entry.id}.png`
            a.click()
          }}
        >
          Download PNG
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          data-testid="gallery-delete"
          onClick={() => void onDelete(entry.id)}
        >
          Delete
        </Button>
      </div>
    </li>
  )
}