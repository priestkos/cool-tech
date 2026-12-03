import {
  decodeLookFromParam,
  encodeLookToParam,
  LOOK_THEMES,
  LOOK_THEME_IDS,
  validateLookPreset,
} from "directed-lighting"

export { LOOK_THEMES, LOOK_THEME_IDS, decodeLookFromParam, encodeLookToParam, validateLookPreset }

export function parseLookSearchParam(search: string): {
  themeId: string | null
  preset: (typeof LOOK_THEMES)[string] | null
} {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
  const raw = params.get("look")
  if (!raw) return { themeId: null, preset: null }
  if (LOOK_THEMES[raw]) return { themeId: raw, preset: LOOK_THEMES[raw] }
  const decoded = decodeLookFromParam(raw)
  return { themeId: null, preset: decoded }
}

export function buildLookShareUrl(baseHref: string, preset: unknown): string {
  const url = new URL(baseHref)
  const param = encodeLookToParam(preset as Parameters<typeof encodeLookToParam>[0])
  url.searchParams.set("look", param)
  return url.toString()
}

export function formatHour(hour: number): string {
  const h = Math.floor(hour) % 24
  const m = Math.floor((hour % 1) * 60)
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}