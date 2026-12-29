import {
  buildFieldList,
  buildForm,
  materialFromTypePreset,
  type MaterialSpec,
} from "@/features/lab/build-scene-object"
import type { EnvironmentId, FieldToggleId, FormOptionId, MaterialTypeId } from "@/lib/lab-catalog"
import { DEFAULT_PRESET_BY_TYPE, DEFAULT_WORD, FIELD_TOGGLES } from "@/lib/lab-catalog"
import { isEnvironmentId, isFieldToggleId, isFormOptionId, isMaterialTypeId } from "@/lib/allowlist"
import { probeWebGpu } from "@/lib/webgpu-capability"
import { createStage, NoWebGPU, presets, type Stage } from "living-materials"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

export type LabStatus =
  | { kind: "loading"; detail: string }
  | { kind: "ready"; fps: number; units: number }
  | { kind: "fallback"; message: string }

type PresetRow = { key: string; type: string; preset: string; label: string }

const DEFAULT_FIELDS = new Set<FieldToggleId>(["breathe", "touch", "wind"])

export function useLivingMaterialsLab(canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  const stageRef = useRef<Stage | null>(null)
  const rebuildGen = useRef(0)

  const gpuProbe = useMemo(() => probeWebGpu(), [])

  const [status, setStatus] = useState<LabStatus>(() =>
    gpuProbe.ready
      ? { kind: "loading", detail: "Starting WebGPU stage…" }
      : { kind: "fallback", message: gpuProbe.reason },
  )
  const [word, setWord] = useState(DEFAULT_WORD)
  const [formId, setFormId] = useState<FormOptionId>("text")
  const [materialType, setMaterialType] = useState<MaterialTypeId>("crystal")
  const [presetName, setPresetName] = useState(DEFAULT_PRESET_BY_TYPE.crystal)
  const [environment, setEnvironment] = useState<EnvironmentId>("dusk")
  const [enabledFields, setEnabledFields] = useState<ReadonlySet<FieldToggleId>>(DEFAULT_FIELDS)
  const [presetRows, setPresetRows] = useState<PresetRow[]>([])
  const [fps, setFps] = useState(0)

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

  const rebuildScene = useCallback(async () => {
    const stage = stageRef.current
    if (!stage) return
    const gen = ++rebuildGen.current
  setStatus({ kind: "loading", detail: "Rebuilding matter…" })

    while (stage.objects.length > 0) {
      stage.objects[0]?.dispose()
    }

    const form = buildForm(formId, word)
    const mat: MaterialSpec = materialFromTypePreset(materialType, presetName)
    const resolved = await presets.find(mat.preset)
    const material = resolved ?? { type: mat.type, preset: mat.preset }

    const count = formId === "text" ? 12000 : 9000

    const obj = stage.add({
      form,
      material,
      count,
      fields: buildFieldList(enabledFields),
      position: [0, formId === "text" ? 0 : 0, 0],
    })
    try {
      await obj.ready
    } catch (e) {
      if (gen !== rebuildGen.current) return
      setStatus({
        kind: "fallback",
        message: e instanceof Error ? e.message : "Failed to build the object.",
      })
      return
    }
    if (gen !== rebuildGen.current) return
    setStatus({
      kind: "ready",
      fps: stage.stats.frame ?? 0,
      units: stage.stats.units,
    })
  }, [enabledFields, formId, materialType, presetName, word])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !gpuProbe.ready) return

    let active = true
    let frameHandle = 0
    let booted = false

    const boot = async () => {
      if (booted) return
      booted = true
      try {
        const stage = await createStage(canvas, {
          quality: "medium",
          env: environment,
          autoplay: true,
          controls: true,
          camera: { position: [0.2, 0.35, 5.2], target: [0, 0.05, 0], fov: 34 },
        })
        if (!active) {
          stage.dispose()
          return
        }
        stageRef.current = stage
        await rebuildScene()

        const tick = () => {
          const s = stageRef.current
          if (!s) return
          const f = s.stats.frame
          if (typeof f === "number" && Number.isFinite(f)) setFps(Math.round(f))
          frameHandle = requestAnimationFrame(tick)
        }
        frameHandle = requestAnimationFrame(tick)
      } catch (e) {
        if (e instanceof NoWebGPU) {
          setStatus({ kind: "fallback", message: e.message })
          return
        }
        setStatus({
          kind: "fallback",
          message: e instanceof Error ? e.message : "WebGPU stage failed to start.",
        })
      }
    }

    void boot()

    return () => {
      active = false
      cancelAnimationFrame(frameHandle)
      stageRef.current?.dispose()
      stageRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one mount per canvas
  }, [canvasRef, gpuProbe.ready])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    try {
      stage.env = environment
    } catch {
      /* unknown env caught at apply */
    }
  }, [environment])

  useEffect(() => {
    if (!stageRef.current) return
    void rebuildScene()
  }, [rebuildScene])

  const setFormSafe = useCallback((id: string) => {
    if (isFormOptionId(id)) setFormId(id)
  }, [])

  const setMaterialTypeSafe = useCallback((id: string) => {
    if (!isMaterialTypeId(id)) return
    setMaterialType(id)
    setPresetName(DEFAULT_PRESET_BY_TYPE[id])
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
      setPresetName(row.preset)
    },
  }
}