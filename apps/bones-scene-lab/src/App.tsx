import { useCallback, useMemo, useState } from 'react'
import { BonesViewport } from '@/components/BonesViewport'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { LAB_SCENES, sceneById, type SceneId } from '@/lib/scenes'
import { seedAfterReload } from '@/lib/lab-seed'
import type { PerfSample } from '@/lib/perf-sample'

export default function App() {
  const [sceneId, setSceneId] = useState<SceneId>('meadow')
  const [seedDraft, setSeedDraft] = useState(11)
  const [appliedSeed, setAppliedSeed] = useState(11)
  const [draftRecipe, setDraftRecipe] = useState(() => sceneById('meadow').defaultRecipe)
  const [appliedRecipe, setAppliedRecipe] = useState(draftRecipe)
  const [reloadKey, setReloadKey] = useState(0)
  const [perf, setPerf] = useState<PerfSample | null>(null)

  const scene = useMemo(() => sceneById(sceneId), [sceneId])

  const pickScene = (id: SceneId) => {
    const next = sceneById(id)
    const nextSeed = seedAfterReload(seedDraft)
    setSceneId(id)
    setDraftRecipe(next.defaultRecipe)
    setAppliedRecipe(next.defaultRecipe)
    setAppliedSeed(nextSeed)
    setReloadKey((k) => k + 1)
    setPerf(null)
  }

  const applyRecipe = () => {
    setAppliedRecipe(draftRecipe)
    setAppliedSeed(seedAfterReload(seedDraft))
    setReloadKey((k) => k + 1)
  }

  const onPerf = useCallback((sample: PerfSample | null) => {
    setPerf(sample)
  }, [])

  return (
    <div className="min-h-dvh bg-background text-foreground" data-testid="bones-lab-shell">
      <header className="border-b px-4 py-3 md:px-6">
        <h1 className="text-lg font-semibold tracking-tight">Bones Scene Lab</h1>
        <p className="text-muted-foreground text-sm">
          Real Bones v0.10.0 Blood browser builds — meadow, town, terrain, foliage, sky.
        </p>
      </header>
      <main className="grid gap-4 p-4 lg:grid-cols-[minmax(280px,360px)_1fr] lg:p-6">
        <aside className="flex flex-col gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Scenes</CardTitle>
              <CardDescription>Engine showcase targets from bloodandbones.dev</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {LAB_SCENES.map((s) => (
                <Button
                  key={s.id}
                  type="button"
                  variant={s.id === sceneId ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => pickScene(s.id)}
                >
                  {s.label}
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Seed</CardTitle>
              <CardDescription>Passed as SEED= into the running game</CardDescription>
            </CardHeader>
            <CardContent className="flex gap-2">
              <Input
                type="number"
                min={0}
                value={seedDraft}
                onChange={(e) => setSeedDraft(Number(e.target.value) || 0)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setAppliedSeed(seedAfterReload(seedDraft))
                    setReloadKey((k) => k + 1)
                  }
                }}
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setAppliedSeed(seedAfterReload(seedDraft))
                  setReloadKey((k) => k + 1)
                }}
              >
                Reload
              </Button>
            </CardContent>
          </Card>

          <Card className="flex min-h-0 flex-1 flex-col">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Text recipe</CardTitle>
              <CardDescription>{scene.recipeHelp}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-2">
              <Label htmlFor="recipe" className="sr-only">
                Recipe
              </Label>
              <Textarea
                id="recipe"
                className="min-h-32 flex-1 font-mono text-xs"
                value={draftRecipe}
                disabled={scene.recipeEnv === 'none'}
                onChange={(e) => setDraftRecipe(e.target.value)}
              />
              <Button type="button" disabled={scene.recipeEnv === 'none'} onClick={applyRecipe}>
                Apply recipe &amp; re-render
              </Button>
            </CardContent>
          </Card>
        </aside>

        <section className="flex min-h-[min(70vh,720px)] flex-col gap-2 lg:min-h-[calc(100dvh-8rem)]">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge variant="secondary">{scene.bundle}</Badge>
            {perf ? (
              <>
                <Badge variant="outline" data-testid="bones-renderer-badge">
                  {perf.rendererLabel}
                </Badge>
                <span className="text-muted-foreground">
                  {perf.fps > 0
                    ? `${perf.fps.toFixed(1)} FPS · frame ${perf.frameMs.toFixed(1)} ms`
                    : perf.frameCount != null
                      ? `${perf.frameCount} frames`
                      : 'Measuring…'}
                  {perf.gpuMs != null && perf.fps > 0 ? ` · GPU ${perf.gpuMs.toFixed(1)} ms` : ''}
                </span>
              </>
            ) : (
              <span className="text-muted-foreground">Waiting for Bones perf…</span>
            )}
          </div>
          <p className="text-muted-foreground text-xs">
            Upstream MIT: see README / UPSTREAM.md (Bones v0.10.0).
          </p>
          <Card className="flex flex-1 overflow-hidden p-0">
            <CardContent className="size-full p-0">
              <BonesViewport
                scene={scene}
                seed={appliedSeed}
                recipeText={appliedRecipe}
                reloadKey={reloadKey}
                onPerf={onPerf}
              />
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  )
}