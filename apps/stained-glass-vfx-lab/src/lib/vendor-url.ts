export type DemoQuery = {
  webgl?: boolean
  /** Skip Techartist Enter gate; sequence autostarts (lab embed). */
  manual?: boolean
}

const VENDOR_INDEX = `${import.meta.env.BASE_URL ?? "/"}vendor/stained-glass-game-vfx/index.html`

export function buildDemoUrl(query: DemoQuery = {}): string {
  const params = new URLSearchParams()
  if (query.manual) params.set("manual", "")
  if (query.webgl) params.set("webgl", "")
  const qs = params.toString()
  return qs ? `${VENDOR_INDEX}?${qs}` : VENDOR_INDEX
}