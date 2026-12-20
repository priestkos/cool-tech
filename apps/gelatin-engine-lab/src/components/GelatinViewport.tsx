import { mountViewer } from '@gelatin/engine'
import { useEffect, useRef, useState } from 'react'
import type { ViewerBackend } from '@/lib/backend'
import {
  bakeVertexDisplacement,
  captureBaseMesh,
  needsCpuDisplacementBake,
  type MeshBuffers,
} from '@/lib/displacement-bake'
import { snapshotFromFieldGraph } from '@/lib/field-inspector'
import type {
  CompiledInspectorSnapshot,
  MaterialPresetId,
  RendererPreference,
  ScenePresetId,
} from '@/lib/lab-types'
import { defaultUniformValues } from '@/lib/material-presets'
import { buildSceneForPreset } from '@/lib/scene-builders'
import type { ConstraintToggleState } from '@/lib/constraints-lab'

type ViewerHandle = Awaited<ReturnType<typeof mountViewer>>

export interface GelatinViewportProps {
  scenePreset: ScenePresetId
  materialPreset: MaterialPresetId
  uniformValues: Record<string, number>
  displacementOn: boolean
  backendPreference: RendererPreference
  constraintToggles: ConstraintToggleState
  onBackendActive: (backend: ViewerBackend | 'failed') => void
  onInspectorSnapshot: (snap: CompiledInspectorSnapshot) => void
  onMountError: (message: string) => void
  captureNonce: number
  onCaptureResult: (info: { backend: string; reason?: string }) => void
}

const PRESET_MATERIAL: Record<ScenePresetId, MaterialPresetId> = {
  water: 'water-waves',
  studio: 'studio-proc',
  terrain: 'terrain-fbm',
  constraints: 'studio-proc',
}

export function GelatinViewport({
  scenePreset,
  materialPreset,
  uniformValues,
  displacementOn,
  backendPreference,
  constraintToggles,
  onBackendActive,
  onInspectorSnapshot,
  onMountError,
  captureNonce,
  onCaptureResult,
}: GelatinViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<ViewerHandle | null>(null)
  const meshRef = useRef<string | null>(null)
  const materialIdRef = useRef<string | null>(null)
  const buffersRef = useRef<MeshBuffers | null>(null)
  const evalVertexRef = useRef<
    | ((
        uniforms: Record<string, number>,
        inputs: {
          position: [number, number, number]
          normal: [number, number, number]
          uv: [number, number]
          time: number
        },
      ) => {
        positionOffset?: [number, number, number]
        displacedPosition?: [number, number, number]
        vertexNormal?: [number, number, number]
      })
    | undefined
  >(undefined)
  const rafRef = useRef<number>(0)
  const timeRef = useRef(0)
  const mountGenRef = useRef(0)
  const [ready, setReady] = useState(false)
  const [mounting, setMounting] = useState(true)

  const propsRef = useRef({
    scenePreset,
    materialPreset,
    uniformValues,
    displacementOn,
    constraintToggles,
  })
  propsRef.current = {
    scenePreset,
    materialPreset,
    uniformValues,
    displacementOn,
    constraintToggles,
  }

  const callbacksRef = useRef({
    onBackendActive,
    onInspectorSnapshot,
    onMountError,
    onCaptureResult,
  })
  callbacksRef.current = { onBackendActive, onInspectorSnapshot, onMountError, onCaptureResult }

  function effectiveMaterialId(): MaterialPresetId {
    const { scenePreset: sp, materialPreset: mp } = propsRef.current
    if (sp === 'constraints' || sp === 'studio') return mp
    return PRESET_MATERIAL[sp] ?? mp
  }

  function syncSceneFromBuilt(
    built: ReturnType<typeof buildSceneForPreset>,
    viewer: ViewerHandle,
  ) {
    meshRef.current = built.meshRef
    materialIdRef.current = built.material.id ?? built.material.name ?? effectiveMaterialId()
    evalVertexRef.current = built.material.fieldGraph.evalVertexCpu
    if (built.meshBuffersSource) {
      buffersRef.current = captureBaseMesh(built.meshBuffersSource)
    } else {
      buffersRef.current = null
    }
    viewer.setScene(built.scene)
    applyUniformsToViewer(viewer)
    maybeBakeOnViewer(viewer)
    callbacksRef.current.onInspectorSnapshot(
      snapshotFromFieldGraph(built.material.fieldGraph as never),
    )
  }

  function applyUniformsToViewer(viewer: ViewerHandle) {
    const meshId = meshRef.current
    if (!meshId) return
    const matId = effectiveMaterialId()
    const values = { ...defaultUniformValues(matId), ...propsRef.current.uniformValues }
    viewer.setUniform(meshId, values)
  }

  function maybeBakeOnViewer(viewer: ViewerHandle) {
    const backend = viewer.backend as ViewerBackend
    const buffers = buffersRef.current
    const meshId = meshRef.current
    const evalVertex = evalVertexRef.current
    const { displacementOn: disp } = propsRef.current
    if (!buffers || !meshId || !evalVertex) return
    if (!needsCpuDisplacementBake(backend, disp, true)) {
      buffers.positions.set(buffers.basePositions)
      buffers.normals.set(buffers.baseNormals)
      viewer.updateMeshVertices(meshId, {
        positions: buffers.basePositions,
        normals: buffers.baseNormals,
      })
      return
    }
    const matId = effectiveMaterialId()
    const values = { ...defaultUniformValues(matId), ...propsRef.current.uniformValues }
    const baked = bakeVertexDisplacement(buffers, evalVertex, values, timeRef.current)
    buffersRef.current = baked
    viewer.updateMeshVertices(meshId, {
      positions: baked.positions,
      normals: baked.normals,
    })
  }

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const gen = ++mountGenRef.current
    let cancelled = false
    setReady(false)
    setMounting(true)
    viewerRef.current?.dispose()
    viewerRef.current = null
    el.replaceChildren()

    ;(async () => {
      try {
        const built = buildSceneForPreset(
          propsRef.current.scenePreset,
          effectiveMaterialId(),
          propsRef.current.displacementOn,
          propsRef.current.constraintToggles,
          timeRef.current,
        )
        const handle = await mountViewer(el, built.scene, {
          preferredBackend: backendPreference,
          strictBackend: true,
          autoFrame: true,
          grid: true,
          environment: { exposure: 1 },
          onBackendSelected: (backend) => {
            callbacksRef.current.onBackendActive(backend as ViewerBackend)
          },
        })
        if (cancelled || gen !== mountGenRef.current) {
          handle.dispose()
          return
        }
        viewerRef.current = handle
        await handle.whenReady()
        if (cancelled || gen !== mountGenRef.current) return
        syncSceneFromBuilt(built, handle)
        callbacksRef.current.onBackendActive(handle.backend as ViewerBackend)
        setReady(true)
        setMounting(false)
      } catch (err) {
        if (cancelled || gen !== mountGenRef.current) return
        const msg = err instanceof Error ? err.message : String(err)
        callbacksRef.current.onMountError(msg)
        callbacksRef.current.onBackendActive('failed')
        setReady(false)
        setMounting(false)
      }
    })()

    return () => {
      cancelled = true
      cancelAnimationFrame(rafRef.current)
      viewerRef.current?.dispose()
      viewerRef.current = null
    }
    // Remount viewer only when backend changes — never on uniform/scene tweaks.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional narrow mount surface
  }, [backendPreference])

  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer || !ready) return
    const built = buildSceneForPreset(
      scenePreset,
      effectiveMaterialId(),
      displacementOn,
      constraintToggles,
      timeRef.current,
    )
    syncSceneFromBuilt(built, viewer)
  }, [ready, scenePreset, materialPreset, displacementOn, constraintToggles])

  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer || !ready) return
    applyUniformsToViewer(viewer)
    maybeBakeOnViewer(viewer)
  }, [ready, uniformValues])

  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer || !ready) return
    const tick = (now: number) => {
      timeRef.current = now * 0.001
      viewer.advance(1 / 60)
      applyUniformsToViewer(viewer)
      maybeBakeOnViewer(viewer)
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [ready])

  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer || !ready || captureNonce === 0) return
    ;(async () => {
      const png = await viewer.capturePNG()
      const backend = (png as { backend?: string }).backend ?? viewer.backend
      const reason = (png as { reason?: string }).reason
      const bytes = new Uint8Array(png)
      const blob = new Blob([bytes], { type: 'image/png' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `gelatin-lab-${backend}.png`
      a.click()
      URL.revokeObjectURL(url)
      callbacksRef.current.onCaptureResult({ backend: String(backend), reason })
    })()
  }, [captureNonce, ready])

  return (
    <div className="relative min-h-[240px] w-full overflow-hidden rounded-lg border bg-black/90">
      <div
        ref={containerRef}
        className="h-[min(52vh,520px)] w-full"
        data-testid="gelatin-canvas-host"
        data-viewer-ready={ready ? 'true' : 'false'}
      />
      {mounting ? (
        <p
          className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground"
          data-testid="viewer-mounting"
        >
          Mounting viewer…
        </p>
      ) : null}
    </div>
  )
}