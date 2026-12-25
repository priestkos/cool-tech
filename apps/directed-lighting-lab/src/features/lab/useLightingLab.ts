import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import * as THREE from "three/webgpu"
import {
  createDirectedLighting,
  createRenderer,
  UnsupportedRendererError,
  type CheckReport,
  type DirectedLightingRig,
} from "directed-lighting"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  buildLookShareUrl,
  encodeLookToParam,
  LOOK_THEME_IDS,
  parseLookSearchParam,
} from "@/features/look/look-share"
import { isSoftwareGlRenderer } from "@/features/lab/detect-renderer-backend"
import { buildDemoScene } from "@/features/scene/build-demo-scene"
import {
  applyPostStackEnabled,
  applyVolumetricsEnabled,
  readFxSnapshot,
  type FxSnapshot,
} from "@/features/lab/fx-controls"

export type LabStatus =
  | { kind: "loading" }
  | { kind: "ready"; webgpu: boolean; backend: string }
  | { kind: "fallback"; message: string }

export function useLightingLab(canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  const rigRef = useRef<DirectedLightingRig | null>(null)
  const rendererRef = useRef<THREE.WebGPURenderer | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const fxBaselineRef = useRef<FxSnapshot | null>(null)

  const [status, setStatus] = useState<LabStatus>({ kind: "loading" })
  const [rigEnabled, setRigEnabled] = useState(true)
  const [hour, setHour] = useState(13)
  const [themeId, setThemeId] = useState<string>("")
  const [lookJson, setLookJson] = useState("")
  const [checkReport, setCheckReport] = useState<CheckReport | null>(null)
  const [volumetricsOn, setVolumetricsOn] = useState(true)
  const [postStackOn, setPostStackOn] = useState(true)

  const webgpuSupported = useMemo(() => typeof navigator !== "undefined" && !!navigator.gpu, [])

  const refreshCheck = useCallback(() => {
    const rig = rigRef.current
    if (!rig) return
    setCheckReport(rig.check())
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let active = true
    let timer: THREE.Timer | null = null
  let rendererLocal: THREE.WebGPURenderer | null = null
  let rigLocal: DirectedLightingRig | null = null
  let controlsLocal: OrbitControls | null = null
  let removeResize: (() => void) | undefined

    const run = async () => {
      try {
        const forceWebGl = isSoftwareGlRenderer()
        let renderer: Awaited<ReturnType<typeof createRenderer>>["renderer"]
        let backend: string
        if (forceWebGl) {
          ;({ renderer, backend } = await createRenderer({ canvas, allowWebGL: true, backend: "webgl" }))
        } else {
          try {
            ;({ renderer, backend } = await createRenderer({ canvas, allowWebGL: true }))
          } catch {
            ;({ renderer, backend } = await createRenderer({ canvas, allowWebGL: true, backend: "webgl" }))
          }
        }
        if (!active) {
          renderer.dispose()
          return
        }
        rendererLocal = renderer
        rendererRef.current = renderer

        const parent = canvas.parentElement
        const w = Math.max(parent?.clientWidth ?? 0, 320)
        const h = Math.max(parent?.clientHeight ?? 0, 280)
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
        renderer.setSize(w, h, false)

        const { scene, camera, buildings, crate } = buildDemoScene()
        const controls = new OrbitControls(camera, canvas)
        controls.enableDamping = true
        controls.target.set(0, 1, 0)
        controlsRef.current = controls
        controlsLocal = controls

        const rig = createDirectedLighting(renderer, scene, camera, { debug: true })
        rigLocal = rig
        rig.addLevel(buildings)
        rig.addActor(crate)

        const initialLook = parseLookSearchParam(window.location.search)
        if (initialLook.themeId) {
          rig.applyLook(initialLook.themeId)
          setThemeId(initialLook.themeId)
        } else if (initialLook.preset) {
          rig.applyLook(initialLook.preset)
        }

        fxBaselineRef.current = readFxSnapshot(rig)
        setHour(rig.daylight.hour)
        setLookJson(JSON.stringify(rig.exportLook("Lab Look"), null, 2))

        if (!active) {
          rig.dispose()
          renderer.dispose()
          return
        }

        rigRef.current = rig
        timer = new THREE.Timer()
        renderer.setAnimationLoop(() => {
          if (!active) return
          timer?.update()
          controls.update()
          rig.update(timer?.getDelta() ?? 0)
          rig.render()
        })

        setStatus({ kind: "ready", webgpu: backend === "webgpu", backend })
        refreshCheck()

        const onResize = () => {
          const pw = Math.max(parent?.clientWidth ?? w, 320)
          const ph = Math.max(parent?.clientHeight ?? h, 280)
          camera.aspect = pw / ph
          camera.updateProjectionMatrix()
          renderer.setSize(pw, ph, false)
        }
        window.addEventListener("resize", onResize)
        onResize()
        removeResize = () => window.removeEventListener("resize", onResize)
      } catch (err) {
        if (!active) return
        const message =
          err instanceof UnsupportedRendererError || (err as Error)?.name === "UnsupportedRendererError"
            ? (err as Error).message
            : err instanceof Error
              ? err.message
              : String(err)
        setStatus({ kind: "fallback", message })
      }
    }

    void run()

    return () => {
      active = false
      removeResize?.()
      rigLocal?.dispose()
      rigRef.current = null
      rendererLocal?.setAnimationLoop(null)
      rendererLocal?.dispose()
      rendererRef.current = null
      controlsLocal?.dispose()
      controlsRef.current = null
    }
  }, [canvasRef, refreshCheck])

  const setKitEnabled = useCallback(
    (on: boolean) => {
      const rig = rigRef.current
      if (!rig) return
      rig.setEnabled(on)
      setRigEnabled(on)
      refreshCheck()
    },
    [refreshCheck]
  )

  const setTimeOfDay = useCallback((value: number) => {
    const rig = rigRef.current
    if (!rig) return
    rig.daylight.setHour(value)
    setHour(value)
    setLookJson(JSON.stringify(rig.exportLook("Lab Look"), null, 2))
  }, [])

  const applyTheme = useCallback(
    (id: string) => {
      const rig = rigRef.current
      if (!rig || !id) return
      rig.applyLook(id)
      setThemeId(id)
      fxBaselineRef.current = readFxSnapshot(rig)
      setHour(rig.daylight.hour)
      setLookJson(JSON.stringify(rig.exportLook(LOOK_THEME_IDS.includes(id) ? id : "Lab Look"), null, 2))
      const url = new URL(window.location.href)
      url.searchParams.set("look", id)
      window.history.replaceState({}, "", url)
      refreshCheck()
    },
    [refreshCheck]
  )

  const copyLookJson = useCallback(() => {
    const rig = rigRef.current
    if (!rig) return
    const json = JSON.stringify(rig.exportLook("Exported Look"), null, 2)
    setLookJson(json)
    void navigator.clipboard?.writeText(json)
  }, [])

  const copyShareLink = useCallback(() => {
    const rig = rigRef.current
    if (!rig) return ""
    const preset = rig.exportLook("Shared Look")
    const link = buildLookShareUrl(window.location.origin + window.location.pathname, preset)
    void navigator.clipboard?.writeText(link)
    const url = new URL(window.location.href)
    url.searchParams.set("look", encodeLookToParam(preset))
    window.history.replaceState({}, "", url)
    return link
  }, [])

  const toggleVolumetrics = useCallback(
    (on: boolean) => {
      const rig = rigRef.current
      if (!rig) return
      applyVolumetricsEnabled(rig, on, fxBaselineRef.current)
      setVolumetricsOn(on)
    },
    []
  )

  const togglePostStack = useCallback(
    (on: boolean) => {
      const rig = rigRef.current
      if (!rig) return
      applyPostStackEnabled(rig, on, fxBaselineRef.current)
      setPostStackOn(on)
      if (on) setVolumetricsOn(true)
    },
    []
  )

  return {
    status,
    webgpuSupported,
    rigEnabled,
    setKitEnabled,
    hour,
    setTimeOfDay,
    themeId,
    applyTheme,
    lookJson,
    copyLookJson,
    copyShareLink,
    checkReport,
    refreshCheck,
    volumetricsOn,
    postStackOn,
    toggleVolumetrics,
    togglePostStack,
    themeIds: LOOK_THEME_IDS,
  }
}