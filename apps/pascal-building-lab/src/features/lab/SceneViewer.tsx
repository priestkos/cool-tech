import { OrbitControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { Viewer, createPlainSnapshotPipeline } from '@pascal-app/viewer'
import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react'
import type { Camera, Scene } from 'three'
import type { WebGPURenderer } from 'three/webgpu'

export type SceneViewerHandle = {
  capturePng: () => Promise<Blob>
}

function SnapshotBridge({
  onMount,
}: {
  onMount: (ctx: { renderer: WebGPURenderer; scene: Scene; camera: Camera }) => void
}) {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    onMount({ renderer: gl as unknown as WebGPURenderer, scene, camera })
  }, [gl, scene, camera, onMount])
  return null
}

export const SceneViewer = forwardRef<SceneViewerHandle, { visible: boolean }>(function SceneViewer(
  { visible },
  ref,
) {
  const ctxRef = useRef<{ renderer: WebGPURenderer; scene: Scene; camera: Camera } | null>(null)

  useImperativeHandle(ref, () => ({
    async capturePng() {
      const ctx = ctxRef.current
      if (!ctx) {
        throw new Error('3D view is not ready for capture')
      }
      const pipeline = await createPlainSnapshotPipeline(ctx)
      if (!pipeline) {
        throw new Error('Snapshot pipeline unavailable (WebGPU required)')
      }
      try {
        const { blob } = await pipeline.capture({ mime: 'image/png' })
        return blob
      } finally {
        pipeline.dispose()
      }
    },
  }))

  return (
    <div className={visible ? 'absolute inset-0' : 'pointer-events-none absolute inset-0 opacity-0'} aria-hidden={!visible}>
      <Viewer>
        <OrbitControls makeDefault target={[3, 1.2, 2]} />
        <SnapshotBridge
          onMount={(ctx) => {
            ctxRef.current = ctx
          }}
        />
      </Viewer>
    </div>
  )
})