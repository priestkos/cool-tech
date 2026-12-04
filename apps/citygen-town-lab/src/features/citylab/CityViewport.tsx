import { forwardRef, useEffect, useImperativeHandle, useRef } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import type { CityData } from "citygen"
import { buildCityGroup, buildZoningOverlay, disposeObject3D, flyPathFromLayout } from "./build-scene"
import type { LabMeshToggles } from "./defaults"

export type CameraPreset = "orbit" | "top" | "street"

export interface CityViewportHandle {
  screenshotPng: () => string | null
  applyPreset: (preset: CameraPreset) => void
  startFlyThrough: () => void
  stopFlyThrough: () => void
}

interface Props {
  city: CityData
  mesh: LabMeshToggles
  trees: boolean
  showZoning: boolean
}

export const CityViewport = forwardRef<CityViewportHandle, Props>(function CityViewport(
  { city, mesh, trees, showZoning },
  ref,
) {
  const mountRef = useRef<HTMLDivElement>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const flyRef = useRef<{ active: boolean; t: number }>({ active: false, t: 0 })
  const flyPathRef = useRef<THREE.Path | null>(null)
  const frameRef = useRef<number>(0)

  useImperativeHandle(ref, () => ({
    screenshotPng() {
      const r = rendererRef.current
      if (!r) return null
      return r.domElement.toDataURL("image/png")
    },
    applyPreset(preset: CameraPreset) {
      const cam = cameraRef.current
      const ctrl = controlsRef.current
      if (!cam || !ctrl) return
      flyRef.current.active = false
      const { minX, maxX, minZ, maxZ } = city.bounds
      const cx = (minX + maxX) / 2
      const cz = (minZ + maxZ) / 2
      const span = Math.max(maxX - minX, maxZ - minZ)
      if (preset === "top") {
        cam.position.set(cx, span * 1.2, cz)
        cam.lookAt(cx, 0, cz)
      } else if (preset === "street") {
        cam.position.set(cx - span * 0.35, 2.4, cz + span * 0.15)
        cam.lookAt(cx + span * 0.2, 1.2, cz)
      } else {
        cam.position.set(cx + span * 0.6, span * 0.45, cz + span * 0.5)
        cam.lookAt(cx, 0, cz)
      }
      ctrl.target.set(cx, 0, cz)
      ctrl.update()
    },
    startFlyThrough() {
      flyRef.current = { active: true, t: 0 }
      controlsRef.current?.enabled && (controlsRef.current.enabled = false)
    },
    stopFlyThrough() {
      flyRef.current.active = false
      if (controlsRef.current) controlsRef.current.enabled = true
    },
  }))

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    const scene = new THREE.Scene()
    scene.background = new THREE.Color("#9bb4c9")
    scene.fog = new THREE.Fog("#9bb4c9", 400, 1400)

    const { minX, maxX, minZ, maxZ } = city.bounds
    const cx = (minX + maxX) / 2
    const cz = (minZ + maxZ) / 2
    const span = Math.max(maxX - minX, maxZ - minZ)

    const camera = new THREE.PerspectiveCamera(55, mount.clientWidth / mount.clientHeight, 0.5, 3000)
    camera.position.set(cx + span * 0.6, span * 0.45, cz + span * 0.5)

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(mount.clientWidth, mount.clientHeight)
    renderer.shadowMap.enabled = true
    mount.appendChild(renderer.domElement)

    const hemi = new THREE.HemisphereLight(0xdce8f4, 0x5a6a52, 0.9)
    scene.add(hemi)
    const sun = new THREE.DirectionalLight(0xffffff, 1.1)
    sun.position.set(cx + 200, 320, cz - 160)
    sun.castShadow = true
    scene.add(sun)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(cx, 0, cz)
    controls.enableDamping = true
    controls.maxPolarAngle = Math.PI / 2 - 0.05
    controls.update()

    sceneRef.current = scene
    cameraRef.current = camera
    rendererRef.current = renderer
    controlsRef.current = controls
    flyPathRef.current = flyPathFromLayout(city)

    const cityGroup = buildCityGroup(city, mesh, trees)
    cityGroup.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) {
        m.castShadow = true
        m.receiveShadow = true
      }
    })
    scene.add(cityGroup)

    let zoning: THREE.Group | null = null
    if (showZoning) {
      zoning = buildZoningOverlay(city)
      scene.add(zoning)
    }

    const onResize = () => {
      const w = mount.clientWidth
      const h = mount.clientHeight
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }
    window.addEventListener("resize", onResize)

    const tick = () => {
      if (flyRef.current.active && flyPathRef.current) {
        const path = flyPathRef.current
        flyRef.current.t += 0.0018
        if (flyRef.current.t > 1) flyRef.current.t = 0
        const u = flyRef.current.t
        const point = path.getPointAt(u)
        const ahead = path.getPointAt(Math.min(1, u + 0.02))
        camera.position.set(point.x, 2.6, -point.y)
        camera.lookAt(ahead.x, 1.4, -ahead.y)
      } else {
        controls.update()
      }
      renderer.render(scene, camera)
      frameRef.current = requestAnimationFrame(tick)
    }
    frameRef.current = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frameRef.current)
      window.removeEventListener("resize", onResize)
      controls.dispose()
      disposeObject3D(cityGroup)
      if (zoning) disposeObject3D(zoning)
      renderer.dispose()
      mount.removeChild(renderer.domElement)
    }
  }, [city, mesh, trees, showZoning])

  return (
    <div
      ref={mountRef}
      className="h-full min-h-[min(52vh,520px)] w-full bg-slate-400"
      role="img"
      aria-label="Three.js preview of the generated town"
    />
  )
})