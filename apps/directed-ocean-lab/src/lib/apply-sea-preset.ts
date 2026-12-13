import type { SeaStatePreset } from "@/lib/presets"

const CONTROL_IDS = ["wind", "heading", "length", "automatic", "fetch"] as const

function canDispatchInput(el: Element | RadioNodeList | null): el is Element {
  return el !== null && "dispatchEvent" in el && typeof el.dispatchEvent === "function"
}

export function applySeaStatePreset(doc: Document, preset: SeaStatePreset): boolean {
  const form = doc.querySelector('form[aria-label="Sea state"]') as HTMLFormElement | null
  if (!form) return false
  const wind = form.elements.namedItem("wind") as HTMLInputElement | null
  const heading = form.elements.namedItem("heading") as HTMLInputElement | null
  const length = form.elements.namedItem("length") as HTMLInputElement | null
  const automatic = form.elements.namedItem("automatic") as HTMLInputElement | null
  const fetch = form.elements.namedItem("fetch") as HTMLInputElement | null
  if (!wind || !heading || !length || !automatic || !fetch) return false

  wind.value = String(preset.wind)
  heading.value = String(preset.heading)
  length.value = String(preset.wavelength)
  automatic.checked = preset.automatic
  fetch.value = String(preset.fetchKm)

  const EventCtor = doc.defaultView?.Event ?? Event
  for (const id of CONTROL_IDS) {
    const el = form.elements.namedItem(id)
    if (canDispatchInput(el)) {
      el.dispatchEvent(new EventCtor("input", { bubbles: true }))
    }
  }
  return true
}