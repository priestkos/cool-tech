import { describe, expect, test } from "bun:test"
import { generateCity, TOWN_CHARACTERS } from "citygen"
import { cityToExport, stableStringify } from "../../lib/city-export"
import { legendKeyForBlock, DISTRICT_LEGEND } from "../../lib/zoning"
import {
  mergeSettingsFromUrl,
  settingsFromSearchParams,
  settingsToSearchParams,
} from "../../lib/url-state"
import { applyCharacterKnobs, DEFAULT_LAB, labToCitySettings } from "./defaults"

describe("citygen determinism", () => {
  test("same settings produce identical export JSON", () => {
    const settings = labToCitySettings({ ...DEFAULT_LAB, seed: 77, character: "village" })
    const a = cityToExport(generateCity(settings))
    const b = cityToExport(generateCity(settings))
    expect(stableStringify(a)).toBe(stableStringify(b))
  })
})

describe("town characters", () => {
  test.each(TOWN_CHARACTERS as unknown as TownCharacter[])(
    "character %s yields roads, blocks, and buildings",
    (character) => {
      const city = generateCity({ seed: 3, character, width: 480, depth: 400, density: 0.85 })
      expect(city.layout.roads.length).toBeGreaterThan(0)
      expect(city.blocks.length).toBeGreaterThan(0)
      expect(city.buildings.length).toBeGreaterThan(0)
    },
  )
})

type TownCharacter = (typeof TOWN_CHARACTERS)[number]

describe("zoning legend", () => {
  test("every block district maps to a legend colour", () => {
    const city = generateCity({ seed: 11, character: "city" })
    const keys = new Set(DISTRICT_LEGEND.map((d) => d.id))
    for (const block of city.blocks) {
      expect(keys.has(legendKeyForBlock(block))).toBe(true)
    }
  })
})

describe("seed URL round-trip", () => {
  test("query params restore lab settings", () => {
    const original = {
      ...DEFAULT_LAB,
      seed: 4242,
      character: "river" as const,
      width: 500,
      depth: 380,
      density: 0.62,
      mesh: { laneMarkings: false, sidewalks: true, buildings: true },
      showZoning: true,
    }
    const qs = settingsToSearchParams(original)
    const parsed = { ...DEFAULT_LAB, ...settingsFromSearchParams(`?${qs}`) }
    expect(parsed.seed).toBe(original.seed)
    expect(parsed.character).toBe(original.character)
    expect(parsed.width).toBe(original.width)
    expect(parsed.mesh.laneMarkings).toBe(false)
    expect(parsed.showZoning).toBe(true)
  })

  test("mergeSettingsFromUrl matches generate output", () => {
    const merged = mergeSettingsFromUrl("?seed=9&character=hill&markings=0&buildings=1")
    const fromCity = generateCity(labToCitySettings(merged))
    const direct = generateCity(
      labToCitySettings(applyCharacterKnobs("hill", { ...DEFAULT_LAB, seed: 9 })),
    )
    expect(cityToExport(fromCity).counts).toEqual(cityToExport(direct).counts)
  })
})

describe("JSON export", () => {
  test("export matches live city data counts", () => {
    const city = generateCity({ seed: 5 })
    const ex = cityToExport(city)
    expect(ex.counts.roads).toBe(city.layout.roads.length)
    expect(ex.counts.buildings).toBe(city.buildings.length)
    expect(ex.settings.seed).toBe(city.settings.seed)
  })
})

describe("runtime network", () => {
  test("lab modules do not call fetch", async () => {
    let calls = 0
    const original = globalThis.fetch
    globalThis.fetch = (() => {
      calls++
      return original("")
    }) as typeof fetch
    try {
      generateCity({ seed: 1 })
      cityToExport(generateCity({ seed: 1 }))
      settingsToSearchParams(DEFAULT_LAB)
    } finally {
      globalThis.fetch = original
    }
    expect(calls).toBe(0)
  })
})