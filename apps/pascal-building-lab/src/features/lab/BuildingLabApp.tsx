import { clearSceneHistory, useScene } from '@pascal-app/core'
import { Download, FolderOpen, Image, Redo2, Save, Undo2, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { buildSampleHouseDocument } from '@/pascal/sample-house'
import { exportDocumentJson, importDocumentJson, loadDocumentFromIdb, saveDocumentToIdb } from '@/pascal/persistence'
import { addDoorOnWall, addWall, addWindowOnWall } from '@/pascal/wall-actions'

import { AboutPanel } from './AboutPanel'
import { PlanCanvas, type LabTool } from './PlanCanvas'
import { SceneViewer, type SceneViewerHandle } from './SceneViewer'

export function BuildingLabApp() {
  const [view, setView] = useState<'plan' | '3d'>('3d')
  const [tool, setTool] = useState<LabTool>('select')
  const [selectedWallId, setSelectedWallId] = useState<string | null>(null)
  const [status, setStatus] = useState<string>('Ready')
  const [pastLen, setPastLen] = useState(0)
  const [futureLen, setFutureLen] = useState(0)
  const viewerRef = useRef<SceneViewerHandle>(null)

  const syncHistory = useCallback(() => {
    const t = useScene.temporal.getState()
    setPastLen(t.pastStates.length)
    setFutureLen(t.futureStates.length)
  }, [])

  useEffect(() => {
    if (useScene.getState().rootNodeIds.length === 0) {
      buildSampleHouseDocument()
      clearSceneHistory()
    }
    syncHistory()
    return useScene.subscribe(syncHistory)
  }, [syncHistory])

  const undo = useCallback(() => {
    useScene.temporal.getState().undo()
    syncHistory()
  }, [syncHistory])

  const redo = useCallback(() => {
    useScene.temporal.getState().redo()
    syncHistory()
  }, [syncHistory])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === '1') setTool('select')
      if (e.key === '2') setTool('wall')
      if (e.key === '3') setTool('door')
      if (e.key === '4') setTool('window')
      if (e.key.toLowerCase() === 'z' && (e.metaKey || e.ctrlKey) && !e.shiftKey) {
        e.preventDefault()
        undo()
      }
      if ((e.key.toLowerCase() === 'z' && (e.metaKey || e.ctrlKey) && e.shiftKey) || e.key.toLowerCase() === 'y') {
        e.preventDefault()
        redo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [redo, undo])

  const onWallSegment = (start: [number, number], end: [number, number]) => {
    addWall(start, end)
    setStatus('Wall added')
    syncHistory()
  }

  const onOpening = (wallId: string, point: [number, number]) => {
    if (tool === 'door') {
      addDoorOnWall(wallId, point)
      setStatus('Door placed')
    } else if (tool === 'window') {
      addWindowOnWall(wallId, point)
      setStatus('Window placed')
    }
    syncHistory()
  }

  const loadSample = () => {
    buildSampleHouseDocument()
    clearSceneHistory()
    setSelectedWallId(null)
    setStatus('Sample house loaded')
    syncHistory()
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-3 md:p-4">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold tracking-tight md:text-xl">Pascal Building Lab</h1>
        <span className="text-muted-foreground text-sm" role="status">
          {status}
        </span>
        <div className="ms-auto flex flex-wrap items-center gap-2">
          <AboutPanel />
        </div>
      </header>

      <div className="flex flex-wrap gap-2" role="toolbar" aria-label="Drawing tools">
        {(
          [
            ['select', 'Select (1)'],
            ['wall', 'Wall (2)'],
            ['door', 'Door (3)'],
            ['window', 'Window (4)'],
          ] as const
        ).map(([id, label]) => (
          <Button
            key={id}
            type="button"
            size="sm"
            variant={tool === id ? 'default' : 'outline'}
            aria-pressed={tool === id}
            onClick={() => setTool(id)}
          >
            {label}
          </Button>
        ))}
        <Button type="button" size="sm" variant="outline" disabled={pastLen === 0} onClick={undo} aria-label="Undo">
          <Undo2 className="size-4" aria-hidden />
          Undo
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={futureLen === 0} onClick={redo} aria-label="Redo">
          <Redo2 className="size-4" aria-hidden />
          Redo
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={loadSample}>
          Load sample house
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={async () => {
            await saveDocumentToIdb()
            setStatus('Saved to IndexedDB')
          }}
        >
          <Save className="size-4" aria-hidden />
          Save local
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={async () => {
            const ok = await loadDocumentFromIdb()
            setStatus(ok ? 'Loaded from IndexedDB' : 'No saved document')
            syncHistory()
          }}
        >
          <FolderOpen className="size-4" aria-hidden />
          Load local
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            const blob = new Blob([exportDocumentJson()], { type: 'application/json' })
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = 'pascal-building-lab.json'
            a.click()
            URL.revokeObjectURL(url)
            setStatus('JSON exported')
          }}
        >
          <Download className="size-4" aria-hidden />
          Export JSON
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            const input = document.createElement('input')
            input.type = 'file'
            input.accept = 'application/json'
            input.onchange = async () => {
              const file = input.files?.[0]
              if (!file) return
              try {
                importDocumentJson(await file.text())
                setStatus('JSON imported')
                syncHistory()
              } catch {
                setStatus('Invalid JSON scene')
              }
            }
            input.click()
          }}
        >
          <Upload className="size-4" aria-hidden />
          Import JSON
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={async () => {
            try {
              setView('3d')
              await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
              const blob = await viewerRef.current?.capturePng()
              if (!blob) throw new Error('Capture failed')
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url
              a.download = 'pascal-building-lab.png'
              a.click()
              URL.revokeObjectURL(url)
              setStatus('PNG snapshot saved')
            } catch (e) {
              setStatus(e instanceof Error ? e.message : 'PNG capture failed')
            }
          }}
        >
          <Image className="size-4" aria-hidden />
          PNG snapshot
        </Button>
      </div>

      <Tabs value={view} onValueChange={(v) => setView(v as 'plan' | '3d')}>
        <TabsList aria-label="View mode">
          <TabsTrigger value="3d">3D orbit</TabsTrigger>
          <TabsTrigger value="plan">2D plan</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="relative min-h-[min(55vh,520px)] flex-1 overflow-hidden rounded-lg border">
        <SceneViewer ref={viewerRef} visible={view === '3d'} />
        {view === 'plan' && (
          <div className="absolute inset-0 z-10 bg-background">
            <PlanCanvas
              tool={tool}
              selectedWallId={selectedWallId}
              onSelectWall={setSelectedWallId}
              onWallSegment={onWallSegment}
              onOpening={onOpening}
            />
          </div>
        )}
      </div>
    </div>
  )
}