import { describe, expect, test } from "bun:test"
import { SEA_STATE_PRESETS, VIEW_PRESETS } from "./presets"
import { buildVendorOceanUrl } from "./vendor-url"

describe("SEA_STATE_PRESETS", () => {
  test("ids are unique and exact", () => {
    const ids = SEA_STATE_PRESETS.map((preset) => preset.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toEqual(["calm", "fresh-breeze", "storm", "long-swell", "fetch-jonswap"])
  })

  test("calm is flat water with a fixed fetch", () => {
    const calm = SEA_STATE_PRESETS.find((preset) => preset.id === "calm")
    expect(calm?.wind).toBe(0)
    expect(calm?.automatic).toBe(false)
    expect(calm?.fetchKm).toBe(35)
  })

  test("storm is a short west sea", () => {
    const storm = SEA_STATE_PRESETS.find((preset) => preset.id === "storm")
    expect(storm?.wind).toBe(22)
    expect(storm?.heading).toBe(270)
    expect(storm?.wavelength).toBe(24)
    expect(storm?.automatic).toBe(false)
  })

  test("long swell uses the benchmark wavelength", () => {
    const swell = SEA_STATE_PRESETS.find((preset) => preset.id === "long-swell")
    expect(swell?.wind).toBe(15)
    expect(swell?.heading).toBe(235)
    expect(swell?.wavelength).toBe(100)
  })

  test("fetch-jonswap is the only automatic preset", () => {
    const automatic = SEA_STATE_PRESETS.filter((preset) => preset.automatic)
    expect(automatic.map((preset) => preset.id)).toEqual(["fetch-jonswap"])
    expect(automatic[0]?.wind).toBe(13)
    expect(automatic[0]?.heading).toBe(45)
    expect(automatic[0]?.fetchKm).toBe(80)
  })

  test("every sea preset has finite numeric fields", () => {
    for (const preset of SEA_STATE_PRESETS) {
      expect(Number.isFinite(preset.wind)).toBe(true)
      expect(Number.isFinite(preset.heading)).toBe(true)
      expect(Number.isFinite(preset.wavelength)).toBe(true)
      expect(Number.isFinite(preset.fetchKm)).toBe(true)
    }
  })
})

describe("VIEW_PRESETS", () => {
  test("ids are exact", () => {
    expect(VIEW_PRESETS.map((preset) => preset.id)).toEqual([
      "default",
      "webgl2",
      "hide-objects",
      "open-water",
    ])
  })

  test("each view preset builds the vendor ocean url", () => {
    const url = (id: string) => {
      const preset = VIEW_PRESETS.find((item) => item.id === id)
      if (!preset) throw new Error(`missing view preset ${id}`)
      return buildVendorOceanUrl(preset.view)
    }
    expect(url("default")).toBe("/vendor/directed-ocean/index.html")
    expect(url("webgl2")).toBe("/vendor/directed-ocean/index.html?backend=webgl2")
    expect(url("hide-objects")).toBe("/vendor/directed-ocean/index.html?hide=barge%2Cisland")
    expect(url("open-water")).toBe(
      "/vendor/directed-ocean/index.html?hide=foam%2Cbuoy%2Cbarge%2Cisland",
    )
  })
})
