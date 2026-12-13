import { describe, expect, test } from "bun:test"
import { applySeaStatePreset } from "./apply-sea-preset"
import { SEA_STATE_PRESETS, type SeaStatePreset } from "./presets"

type Control = {
  value: string
  checked: boolean
  events: Event[]
  dispatchEvent?: ((event: Event) => boolean) | string
}

function control(mode: "function" | "missing" | "non-function" = "function"): Control {
  const events: Event[] = []
  const base: Control = { value: "", checked: false, events }
  if (mode === "missing") return base
  if (mode === "non-function") return { ...base, dispatchEvent: "nope" }
  return {
    ...base,
    dispatchEvent(event: Event) {
      events.push(event)
      return true
    },
  }
}

function seaPreset(id: string): SeaStatePreset {
  const found = SEA_STATE_PRESETS.find((preset) => preset.id === id)
  if (!found) throw new Error(`missing sea preset ${id}`)
  return found
}

function fakeDocument(
  ids: string[] | null,
  defaultView: { Event: typeof Event } | null = null,
  modes: Record<string, "function" | "missing" | "non-function"> = {},
) {
  const controls = new Map<string, Control>()
  if (ids) {
    for (const id of ids) controls.set(id, control(modes[id]))
  }
  const form = {
    elements: {
      namedItem(name: string) {
        return controls.get(name) ?? null
      },
    },
  }
  const doc = {
    querySelector(selector: string) {
      if (selector !== 'form[aria-label="Sea state"]' || ids === null) return null
      return form
    },
    defaultView,
  }
  return { doc: doc as unknown as Document, controls }
}

const ALL_IDS = ["wind", "heading", "length", "automatic", "fetch", "distance"]

describe("applySeaStatePreset", () => {
  test("missing form applies nothing", () => {
    const { doc } = fakeDocument(null)
    expect(applySeaStatePreset(doc, seaPreset("storm"))).toBe(false)
  })

  test("a missing fetch control writes nothing", () => {
    const { doc, controls } = fakeDocument(["wind", "heading", "length", "automatic"])
    expect(applySeaStatePreset(doc, seaPreset("storm"))).toBe(false)
    expect(controls.get("wind")?.value).toBe("")
  })

  test("storm writes the five controls and bubbles input", () => {
    const { doc, controls } = fakeDocument(ALL_IDS)
    const storm = seaPreset("storm")
    expect(applySeaStatePreset(doc, storm)).toBe(true)
    expect(controls.get("wind")?.value).toBe(String(storm.wind))
    expect(controls.get("heading")?.value).toBe(String(storm.heading))
    expect(controls.get("length")?.value).toBe(String(storm.wavelength))
    expect(controls.get("fetch")?.value).toBe(String(storm.fetchKm))
    expect(controls.get("automatic")?.checked).toBe(false)
    expect(controls.get("distance")?.value).toBe("")

    const order = ["wind", "heading", "length", "automatic", "fetch"]
    for (const id of order) {
      const events = controls.get(id)?.events ?? []
      expect(events).toHaveLength(1)
      expect(events[0]?.type).toBe("input")
      expect(events[0]?.bubbles).toBe(true)
    }
    expect(controls.get("distance")?.events).toEqual([])
  })

  test("fetch-jonswap checks automatic and sets fetch", () => {
    const { doc, controls } = fakeDocument(ALL_IDS)
    expect(applySeaStatePreset(doc, seaPreset("fetch-jonswap"))).toBe(true)
    expect(controls.get("automatic")?.checked).toBe(true)
    expect(controls.get("fetch")?.value).toBe("80")
  })

  test("calm writes a zero wind", () => {
    const { doc, controls } = fakeDocument(ALL_IDS)
    expect(applySeaStatePreset(doc, seaPreset("calm"))).toBe(true)
    expect(controls.get("wind")?.value).toBe("0")
  })

  test("a null defaultView still dispatches the global Event", () => {
    const { doc, controls } = fakeDocument(ALL_IDS, null)
    expect(applySeaStatePreset(doc, seaPreset("calm"))).toBe(true)
    const event = controls.get("wind")?.events[0]
    expect(event).toBeInstanceOf(Event)
    expect(event?.constructor).toBe(Event)
    expect(event?.type).toBe("input")
    expect(event?.bubbles).toBe(true)
  })

  test("controls that cannot dispatch still receive the preset", () => {
    const { doc, controls } = fakeDocument(ALL_IDS, null, {
      automatic: "missing",
      fetch: "non-function",
    })
    expect(applySeaStatePreset(doc, seaPreset("fetch-jonswap"))).toBe(true)
    expect(controls.get("automatic")?.checked).toBe(true)
    expect(controls.get("automatic")?.events).toEqual([])
    expect(controls.get("fetch")?.value).toBe("80")
    expect(controls.get("fetch")?.events).toEqual([])
    for (const id of ["wind", "heading", "length"]) {
      expect(controls.get(id)?.events).toHaveLength(1)
    }
  })

  test("defaultView.Event is the constructor that is dispatched", () => {
    class FrameEvent extends Event {
      source = "frame"
    }
    const { doc, controls } = fakeDocument(ALL_IDS, { Event: FrameEvent })
    expect(applySeaStatePreset(doc, seaPreset("calm"))).toBe(true)
    for (const id of ["wind", "heading", "length", "automatic", "fetch"]) {
      const event = controls.get(id)?.events[0]
      expect(event).toBeInstanceOf(FrameEvent)
      expect(event?.constructor).toBe(FrameEvent)
      expect((event as FrameEvent).source).toBe("frame")
    }
  })
})
