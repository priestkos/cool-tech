import { buildFieldList, buildForm } from "@/features/lab/build-scene-object"
import type { EnvironmentId, FieldToggleId, FormOptionId, MaterialTypeId } from "@/lib/lab-catalog"
import { DEFAULT_PRESET_BY_TYPE, DEFAULT_WORD, FIELD_TOGGLES } from "@/lib/lab-catalog"
import { isEnvironmentId, isFieldToggleId, isFormOptionId, isMaterialTypeId } from "@/lib/allowlist"
import { frameGapToFps } from "@/lib/frame-gap"
import { presetNameToCatalogKey } from "@/lib/preset-catalog-key"
import { resolveMaterialPreset } from "@/lib/resolve-preset"
import { probeWebGpu } from "@/lib/webgpu-capability"
import { createStage, NoWebGPU, presets, type Stage } from "living-materials"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

export type LabStatus =
  | { kind: "loading"; detail: string }
  | { kind: "ready"; fps: number; units: number }
  | { kind: "webgpu-unavailable"; message: string }
  | { kind: "error"; message: string }

type PresetRow = { key: string; type: string; preset: string; label: string }

type SceneParams = {
  word: string
  formId: FormOptionId
  materialType: MaterialTypeId
  presetName: string
  environment: EnvironmentId
  enabledFields: ReadonlySet<FieldToggleId>
}

const DEFAULT_FIELDS = new Set<FieldToggleId>(["breathe", "touch", "wind"])

export function useLivingMaterialsLab(canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  const stageRef = useRef<Stage | null>(null)
  const rebuildGen = useRef(0)
  const rebuildBusy = useRef(false)
  const rebuildAgain = useRef(false)

  const gpuProbe = useMemo(() => probeWebGpu(), [])

  const [status, setStatus] = useState<LabStatus>(() =>
    gpuProbe.ready
      ? { kind: "loading", detail: "Starting WebGPU stage…" }
      : { kind: "webgpu-unavailable", message: gpuProbe.reason },
  )
  const [word, setWord] = useState(DEFAULT_WORD)
  const [formId, setFormId] = useState<FormOptionId>("text")
  const [materialType, setMaterialType] = useState<MaterialTypeId>("crystal")
  const [presetName, setPresetName] = useState(DEFAULT_PRESET_BY_TYPE.crystal)
  const [environment, setEnvironment] = useState<EnvironmentId>("dusk")
  const [enabledFields, setEnabledFields] = useState<ReadonlySet<FieldToggleId>>(DEFAULT_FIELDS)
  const [presetRows, setPresetRows] = useState<PresetRow[]>([])
  const [fps, setFps] = useState(0)

  const sceneRef = useRef<SceneParams>({
    word,
    formId,
    materialType,
    presetName,
    environment,
    enabledFields,
  })

  useEffect(() => {
    sceneRef.current = { word, formId, materialType, presetName, environment, enabledFields }
  }, [word, formId, materialType, presetName, environment, enabledFields])

  useEffect(() => {
    let cancelled = false
    presets.all().then((all) => {
      if (cancelled) return
      const rows: PresetRow[] = []
      for (const [key, p] of Object.entries(all)) {
        if (!p || typeof p !== "object") continue
        const row = p as { type: string; preset: string; label?: string }
        rows.push({
          key,
          type: row.type,
          preset: row.preset,
          label: row.label || key,
        })
      }
      rows.sort((a, b) => a.label.localeCompare(b.label))
      setPresetRows(rows)
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (presetRows.length === 0) return
    setPresetName((current) => {
      const next = presetNameToCatalogKey(presetRows, materialType, current)
      return next === current ? current : next
    })
  }, [presetRows, materialType])

  const isRebuildCurrent = (gen: number, stage: Stage) =>
    gen === rebuildGen.current && stageRef.current === stage

  const runRebuild = useCallback(async () => {
    const stage = stageRef.current
    if (!stage) return

    const gen = ++rebuildGen.current
    const params = sceneRef.current
    setStatus({ kind: "loading", detail: "Rebuilding matter…" })

    try {
      while (stage.objects.length > 0) {
        stage.objects[0]?.dispose()
      }

      const form = buildForm(params.formId, params.word)
      const material = await resolveMaterialPreset(params.materialType, params.presetName)
      if (!isRebuildCurrent(gen, stage)) return

      const count = params.formId === "text" ? 12000 : 9000

      const obj = stage.add({
        form,
        material,
        count,
        fields: buildFieldList(params.enabledFields),
        position: [0, 0, 0],
      })
      try {
        await obj.ready
      } catch (e) {
        if (!isRebuildCurrent(gen, stage)) {
          obj.dispose()
          return
        }
        setStatus({
          kind: "error",
          message: e instanceof Error ? e.message : "Failed to build the object.",
        })
        return
      }
      if (!isRebuildCurrent(gen, stage)) {
        obj.dispose()
        return
      }
      setStatus({
        kind: "ready",
        fps: frameGapToFps(stage.stats.frame),
        units: stage.stats.units,
      })
    } catch (e) {
      if (!isRebuildCurrent(gen, stage)) return
      setStatus({
        kind: "error",
        message: e instanceof Error ? e.message : "Failed to rebuild the scene.",
      })
    }
  }, [])

  const scheduleRebuild = useCallback(() => {
    if (rebuildBusy.current) {
      rebuildAgain.current = true
      return
    }
    rebuildBusy.current = true
    void (async () => {
      try {
        do {
          rebuildAgain.current = false
          await runRebuild()
        } while (rebuildAgain.current)
      } catch (e) {
        if (stageRef.current) {
          setStatus({
            kind: "error",
            message: e instanceof Error ? e.message : "Failed to rebuild the scene.",
          })
        }
      } finally {
        rebuildBusy.current = false
      }
    })()
  }, [runRebuild])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !gpuProbe.ready) return

    let active = true
    let frameHandle = 0

    const boot = async () => {
      try {
        const params = sceneRef.current
        const stage = await createStage(canvas, {
          quality: "medium",
          env: params.environment,
          autoplay: true,
          controls: true,
          camera: { position: [0.2, 0.35, 5.2], target: [0, 0.05, 0], fov: 34 },
        })
        if (!active) {
          stage.dispose()
          return
        }
        stageRef.current = stage
        scheduleRebuild()

        const tick = () => {
          const s = stageRef.current
          if (!s) return
          const gap = s.stats.frame
          if (typeof gap === "number" && Number.isFinite(gap)) {
            setFps(frameGapToFps(gap))
          }
          frameHandle = requestAnimationFrame(tick)
        }
        frameHandle = requestAnimationFrame(tick)
      } catch (e) {
        if (e instanceof NoWebGPU) {
          setStatus({ kind: "webgpu-unavailable", message: e.message })
          return
        }
        setStatus({
          kind: "error",
          message: e instanceof Error ? e.message : "WebGPU stage failed to start.",
        })
      }
    }

    void boot()

    return () => {
      active = false
      rebuildGen.current += 1
      cancelAnimationFrame(frameHandle)
      stageRef.current?.dispose()
      stageRef.current = null
    }
  }, [canvasRef, gpuProbe.ready, scheduleRebuild])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    try {
      stage.env = sceneRef.current.environment
    } catch {
      /* unknown env caught at apply */
    }
  }, [environment])

  useEffect(() => {
    if (!stageRef.current) return
    scheduleRebuild()
  }, [word, formId, materialType, presetName, enabledFields, scheduleRebuild])

  const setFormSafe = useCallback((id: string) => {
    if (isFormOptionId(id)) setFormId(id)
  }, [])

  const presetRowsRef = useRef(presetRows)
  useEffect(() => {
    presetRowsRef.current = presetRows
  }, [presetRows])

  const setMaterialTypeSafe = useCallback((id: string) => {
    if (!isMaterialTypeId(id)) return
    setMaterialType(id)
    const fallback = DEFAULT_PRESET_BY_TYPE[id]
    const row =
      presetRowsRef.current.find((r) => r.type === id && r.preset === fallback) ??
      presetRowsRef.current.find((r) => r.type === id)
    setPresetName(
      row?.key ??
        presetNameToCatalogKey(presetRowsRef.current, id, `${id}/${fallback}`),
    )
  }, [])

  const setEnvironmentSafe = useCallback((id: string) => {
    if (isEnvironmentId(id)) setEnvironment(id)
  }, [])

  const toggleField = useCallback((id: string, on: boolean) => {
    if (!isFieldToggleId(id)) return
    setEnabledFields((prev) => {
      const next = new Set(prev)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }, [])

  const presetsForType = useMemo(
    () => presetRows.filter((r) => r.type === materialType),
    [materialType, presetRows],
  )

  return {
    status,
    gpuProbe,
    word,
    setWord,
    formId,
    setFormId: setFormSafe,
    materialType,
    setMaterialType: setMaterialTypeSafe,
    presetName,
    setPresetName,
    environment,
    setEnvironment: setEnvironmentSafe,
    enabledFields,
    toggleField,
    fieldOptions: FIELD_TOGGLES,
    presetsForType,
    fps,
    applyPresetRow: (row: PresetRow) => {
      if (!isMaterialTypeId(row.type)) return
      setMaterialType(row.type)
      setPresetName(row.key)
    },
  }
}