import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { codeForStage, buildPipeStages } from "@/features/forma/pipe-stages"
import { withFaceHighlight } from "@/features/forma/face-highlight"
import { evaluatePipeScript, type EvalResult } from "@/features/forma/forma-client"
import { presetBySlug, PIPE_PRESETS, type PresetSlug } from "@/features/forma/presets"
import type { FaceSelector } from "@/features/forma/selectors"

const DEFAULT_CODE = presetBySlug("mug").code

export function usePipeLab() {
  const [source, setSource] = useState(DEFAULT_CODE)
  const [faceSelector, setFaceSelector] = useState<FaceSelector | null>("top")
  const [scrubIndex, setScrubIndex] = useState<number | null>(null)
  const [evalResult, setEvalResult] = useState<EvalResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const stages = useMemo(() => buildPipeStages(source), [source])
  const effectiveSource = useMemo(() => {
    const base =
      scrubIndex === null ? source : codeForStage(source, scrubIndex)
    return withFaceHighlight(base, faceSelector)
  }, [source, scrubIndex, faceSelector])

  const runEval = useCallback(async (code: string) => {
    setLoading(true)
    setError(null)
    try {
      const result = await evaluatePipeScript(code)
      setEvalResult(result)
    } catch (err) {
      setEvalResult(null)
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      void runEval(effectiveSource)
    }, 350)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [effectiveSource, runEval])

  useEffect(() => {
    if (scrubIndex !== null && scrubIndex >= stages.length) {
      setScrubIndex(stages.length > 0 ? stages.length - 1 : null)
    }
  }, [scrubIndex, stages.length])

  const loadPreset = useCallback((slug: PresetSlug) => {
    setSource(presetBySlug(slug).code)
    setScrubIndex(null)
    setError(null)
  }, [])

  return {
    source,
    setSource,
    faceSelector,
    setFaceSelector,
    scrubIndex,
    setScrubIndex,
    stages,
    evalResult,
    error,
    loading,
    effectiveSource,
    presets: PIPE_PRESETS,
    loadPreset,
    rerun: () => void runEval(effectiveSource),
  }
}