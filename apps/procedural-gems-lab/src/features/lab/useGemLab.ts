import { useCallback, useState } from "react"
import type { GemLabOptions } from "./types"
import { DEFAULT_LAB } from "./types"

export function useGemLab() {
  const [options, setOptions] = useState<GemLabOptions>(DEFAULT_LAB)
  const [exporting, setExporting] = useState(false)

  const patch = useCallback((partial: Partial<GemLabOptions>) => {
    setOptions((prev) => ({ ...prev, ...partial }))
  }, [])

  const randomizeSeed = useCallback(() => {
    setOptions((prev) => ({ ...prev, seed: Math.floor(Math.random() * 999_999) }))
  }, [])

  return { options, patch, randomizeSeed, exporting, setExporting }
}