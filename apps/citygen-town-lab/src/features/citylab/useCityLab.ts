import { generateCity } from "citygen"
import { useCallback, useEffect, useMemo, useState } from "react"
import { labToCitySettings, randomSeed, type LabSettings, applyCharacterKnobs } from "./defaults"
import { buildCityGroup, disposeObject3D } from "./build-scene"
import { settingsToSearchParams, mergeSettingsFromUrl } from "@/lib/url-state"
import type { TownCharacter } from "citygen"

export interface GenerationTimings {
  generateMs: number
  meshMs: number
}

function initialSettings(): LabSettings {
  if (typeof window === "undefined") {
    return mergeSettingsFromUrl("")
  }
  return mergeSettingsFromUrl(window.location.search)
}

export function useCityLab() {
  const [settings, setSettings] = useState<LabSettings>(initialSettings)
  const [timings, setTimings] = useState<GenerationTimings>({ generateMs: 0, meshMs: 0 })

  const citySettings = useMemo(() => labToCitySettings(settings), [settings])

  const city = useMemo(() => {
    const t0 = performance.now()
    const data = generateCity(citySettings)
    const t1 = performance.now()
    const probe = buildCityGroup(data, settings.mesh, settings.trees)
    disposeObject3D(probe)
    const t2 = performance.now()
    setTimings({ generateMs: t1 - t0, meshMs: t2 - t1 })
    return data
  }, [citySettings, settings.mesh, settings.trees])

  useEffect(() => {
    const next = `?${settingsToSearchParams(settings)}`
    const url = `${window.location.pathname}${next}`
    window.history.replaceState(null, "", url)
  }, [settings])

  const patch = useCallback((partial: Partial<LabSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }))
  }, [])

  const setCharacter = useCallback((character: TownCharacter) => {
    setSettings((prev) => applyCharacterKnobs(character, prev))
  }, [])

  const randomizeSeed = useCallback(() => {
    patch({ seed: randomSeed() })
  }, [patch])

  const shareUrl = useCallback(() => {
    return `${window.location.origin}${window.location.pathname}?${settingsToSearchParams(settings)}`
  }, [settings])

  return {
    settings,
    patch,
    setCharacter,
    randomizeSeed,
    city,
    timings,
    shareUrl,
    citySettings,
  }
}

export type CityLab = ReturnType<typeof useCityLab>