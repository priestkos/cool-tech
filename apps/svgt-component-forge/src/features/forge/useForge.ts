import { useCallback, useMemo, useState } from "react"
import {
  convertSvg,
  DEFAULT_SETTINGS,
  FRAMEWORK_IDS,
  type ConvertResult,
  type ForgeSettings,
  type Framework,
} from "./convert"
import { SAMPLE_SVGS, type SampleId } from "./samples"

export function useForge() {
  const [svg, setSvg] = useState<string>(SAMPLE_SVGS.simpleIcon)
  const [framework, setFramework] = useState<Framework>("react")
  const [settings, setSettings] = useState<ForgeSettings>(DEFAULT_SETTINGS)

  const result: ConvertResult = useMemo(
    () => convertSvg(svg, framework, settings),
    [svg, framework, settings],
  )

  const patchSettings = useCallback((patch: Partial<ForgeSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }))
  }, [])

  const loadSample = useCallback((id: SampleId) => {
    setSvg(SAMPLE_SVGS[id])
  }, [])

  const onFileText = useCallback((text: string) => {
    setSvg(text)
  }, [])

  return {
    svg,
    setSvg,
    framework,
    setFramework,
    settings,
    patchSettings,
    result,
    loadSample,
    onFileText,
    frameworks: FRAMEWORK_IDS,
  }
}

export type ForgeApi = ReturnType<typeof useForge>