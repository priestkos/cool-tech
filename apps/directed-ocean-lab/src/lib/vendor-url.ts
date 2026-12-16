const HIDE_IDS = ["foam", "buoy", "barge", "island"] as const

export type HideId = (typeof HIDE_IDS)[number]

export type ViewQuery = {
  backend?: "webgl2"
  hide?: HideId[]
}

const VENDOR_BASE = `${import.meta.env.BASE_URL ?? "/"}vendor/directed-ocean/index.html`

export function buildVendorOceanUrl(query: ViewQuery = {}): string {
  const params = new URLSearchParams()
  if (query.backend === "webgl2") params.set("backend", "webgl2")
  if (query.hide?.length) params.set("hide", query.hide.join(","))
  const qs = params.toString()
  return qs ? `${VENDOR_BASE}?${qs}` : VENDOR_BASE
}

export function parseVendorOceanUrl(href: string): ViewQuery {
  const url = new URL(href, "http://lab.local")
  const backend = url.searchParams.get("backend")
  const hideRaw = url.searchParams.get("hide")
  const hide = hideRaw
    ? hideRaw.split(",").filter((id): id is HideId => (HIDE_IDS as readonly string[]).includes(id))
    : undefined
  return {
    ...(backend === "webgl2" ? { backend: "webgl2" as const } : {}),
    ...(hide?.length ? { hide } : {}),
  }
}