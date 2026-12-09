import { useEffect, useRef } from "react"
import {
  AmbientLight,
  Box3,
  Color,
  DirectionalLight,
  GridHelper,
  Group,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three"
import { bytesToArrayBuffer } from "@/lib/bytes"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"

interface MeshViewerProps {
  glb: Uint8Array | null
  loading?: boolean
}

export function MeshViewer({ glb, loading }: MeshViewerProps) {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const scene = new Scene()
    scene.background = new Color(0xf4f6f8)

    const modelRoot = new Group()
    scene.add(modelRoot)

    const camera = new PerspectiveCamera(45, 1, 0.01, 200)
    camera.position.set(2.4, 1.8, 2.6)

    const renderer = new WebGLRenderer({ antialias: true, alpha: false })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    host.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true

    scene.add(new AmbientLight(0xffffff, 0.55))
    const key = new DirectionalLight(0xffffff, 1.1)
    key.position.set(4, 6, 3)
    scene.add(key)

    const grid = new GridHelper(6, 24, 0xc4ccd6, 0xdde3ea)
    grid.position.y = -0.001
    scene.add(grid)

    let frame = 0
    const animate = () => {
      frame = requestAnimationFrame(animate)
      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    const resize = () => {
      const { clientWidth, clientHeight } = host
      if (clientWidth === 0 || clientHeight === 0) return
      camera.aspect = clientWidth / clientHeight
      camera.updateProjectionMatrix()
      renderer.setSize(clientWidth, clientHeight, false)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(host)

    let disposed = false

    const clearModel = () => {
      while (modelRoot.children.length > 0) {
        const child = modelRoot.children.pop()
        child?.traverse((obj) => {
          const mesh = obj as {
            geometry?: { dispose(): void }
            material?: { dispose(): void } | { dispose(): void }[]
          }
          mesh.geometry?.dispose()
          const mat = mesh.material
          if (Array.isArray(mat)) {
            mat.forEach((m) => m.dispose())
          } else {
            mat?.dispose()
          }
        })
      }
    }

    const loadGlb = async (bytes: Uint8Array) => {
      clearModel()
      const loader = new GLTFLoader()
      const blob = new Blob([bytesToArrayBuffer(bytes)], { type: "model/gltf-binary" })
      const url = URL.createObjectURL(blob)
      try {
        const gltf = await loader.loadAsync(url)
        if (disposed) return
        modelRoot.add(gltf.scene)

        const box = new Box3().setFromObject(modelRoot)
        const center = box.getCenter(new Vector3())
        const size = box.getSize(new Vector3())
        const maxDim = Math.max(size.x, size.y, size.z, 0.5)
        const dist = maxDim * 2.2
        camera.position.set(center.x + dist, center.y + dist * 0.65, center.z + dist)
        controls.target.copy(center)
        controls.update()
      } finally {
        URL.revokeObjectURL(url)
      }
    }

    if (glb && glb.byteLength > 0) {
      void loadGlb(glb)
    }

    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      clearModel()
      renderer.dispose()
      host.removeChild(renderer.domElement)
    }
  }, [glb])

  return (
    <div className="relative h-full min-h-[280px] w-full overflow-hidden rounded-lg border bg-card">
      <div ref={hostRef} className="absolute inset-0" />
      {loading ? (
        <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-center">
          <span className="rounded-full bg-background/90 px-3 py-1 text-xs text-muted-foreground shadow-sm">
            Evaluating pipe…
          </span>
        </div>
      ) : null}
    </div>
  )
}