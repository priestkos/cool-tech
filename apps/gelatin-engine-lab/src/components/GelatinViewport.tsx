import { mountViewer } from '@gelatin/engine'
import { useCallback, useEffect, useRef, useState } from 'react'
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
  const [ready, setReady] = useState(false)

  const effectiveMaterial =
    scenePreset === 'constraints' || scenePreset === 'studio'
      ? materialPreset
      : (PRESET_MATERIAL[scenePreset] ?? materialPreset)

  const rebuildScene = useCallback(() => {
    const built = buildSceneForPreset(
      scenePreset,
      effectiveMaterial,
      displacementOn,
      constraintToggles,
      timeRef.current,
    )
    meshRef.current = built.meshRef
    materialIdRef.current = built.material.id ?? built.material.name ?? effectiveMaterial
    evalVertexRef.current = built.material.fieldGraph.evalVertexCpu
    if (built.meshBuffersSource) {
      buffersRef.current = captureBaseMesh(built.meshBuffersSource)
    } else {
      buffersRef.current = null
    }
    return built.scene
  }, [constraintToggles, displacementOn, effectiveMaterial, scenePreset])

  const emitInspector = useCallback(() => {
    const built = buildSceneForPreset(
      scenePreset,
      effectiveMaterial,
      displacementOn,
      constraintToggles,
      timeRef.current,
    )
    onInspectorSnapshot(snapshotFromFieldGraph(built.material.fieldGraph as never))
  }, [
    constraintToggles,
    displacementOn,
    effectiveMaterial,
    onInspectorSnapshot,
    scenePreset,
  ])

  const applyUniforms = useCallback(
    (viewer: ViewerHandle) => {
      const refs = [meshRef.current, materialIdRef.current, effectiveMaterial].filter(
        Boolean,
      ) as string[]
      const values = { ...defaultUniformValues(effectiveMaterial), ...uniformValues }
      for (const [name, value] of Object.entries(values)) {
        for (const ref of refs) {
          try {
            viewer.setUniform(ref, name, value)
            break
          } catch {
            /* try next ref */
          }
        }
      }
    },
    [effectiveMaterial, uniformValues],
  )

  const maybeBake = useCallback(
    (viewer: ViewerHandle) => {
      const backend = viewer.backend as ViewerBackend
      const buffers = buffersRef.current
      const meshId = meshRef.current
      const evalVertex = evalVertexRef.current
      if (!buffers || !meshId || !evalVertex) return
      if (!needsCpuDisplacementBake(backend, displacementOn, true)) {
        if (buffers.positions !== buffers.basePositions) {
          buffers.positions.set(buffers.basePositions)
          buffers.normals.set(buffers.baseNormals)
          viewer.updateMeshVertices(meshId, {
            positions: buffers.basePositions,
            normals: buffers.baseNormals,
          })
        }
        return
      }
      const values = { ...defaultUniformValues(effectiveMaterial), ...uniformValues }
      const baked = bakeVertexDisplacement(buffers, evalVertex, values, timeRef.current)
      buffersRef.current = baked
      viewer.updateMeshVertices(meshId, {
        positions: baked.positions,
        normals: baked.normals,
      })
    },
    [displacementOn, effectiveMaterial, uniformValues],
  )

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    let cancelled = false
    setReady(false)
    viewerRef.current?.dispose()
    viewerRef.current = null

    ;(async () => {
      try {
        const scene = rebuildScene()
        const handle = await mountViewer(el, scene, {
          preferredBackend: backendPreference,
          strictBackend: true,
          autoFrame: true,
          grid: true,
          environment: { exposure: 1 },
          onBackendSelected: (backend) => {
            onBackendActive(backend as ViewerBackend)
          },
        })
        if (cancelled) {
          handle.dispose()
          return
        }
        viewerRef.current = handle
        await handle.whenReady()
        applyUniforms(handle)
        maybeBake(handle)
        onBackendActive(handle.backend as ViewerBackend)
        emitInspector()
        setReady(true)
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        onMountError(msg)
        onBackendActive('failed')
      }
    })()

    return () => {
      cancelled = true
      cancelAnimationFrame(rafRef.current)
      viewerRef.current?.dispose()
      viewerRef.current = null
    }
  }, [
    applyUniforms,
    backendPreference,
    emitInspector,
    maybeBake,
    onBackendActive,
    onMountError,
    rebuildScene,
  ])

  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer || !ready) return
    const scene = rebuildScene()
    viewer.setScene(scene)
    applyUniforms(viewer)
    maybeBake(viewer)
    emitInspector()
  }, [applyUniforms, emitInspector, maybeBake, ready, rebuildScene])

  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer || !ready) return
    const tick = (now: number) => {
      timeRef.current = now * 0.001
      viewer.advance(1 / 60)
      applyUniforms(viewer)
      maybeBake(viewer)
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [applyUniforms, maybeBake, ready])

  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer || !ready) return
    applyUniforms(viewer)
    maybeBake(viewer)
  }, [applyUniforms, maybeBake, ready, uniformValues])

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
      onCaptureResult({ backend: String(backend), reason })
    })()
  }, [captureNonce, onCaptureResult, ready])

  return (
    <div className="relative min-h-[240px] w-full overflow-hidden rounded-lg border bg-black/90">
      <div ref={containerRef} className="h-[min(52vh,520px)] w-full" data-testid="gelatin-canvas-host" />
      {!ready ? (
        <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
          Mounting viewer…
        </p>
      ) : null}
    </div>
  )
}