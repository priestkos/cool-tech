import { describe, expect, test } from "bun:test"
import { TOWN_CHARACTERS, TOWN_CHARACTER_KNOBS } from "citygen"
import { applyCharacterKnobs, DEFAULT_LAB, parseBool, parseNumber } from "../features/citylab/defaults"
import { mergeSettingsFromUrl, settingsFromSearchParams } from "./url-state"

describe("parseNumber", () => {
  test("drops empty and non-finite values", () => {
    expect(parseNumber(null)).toBeUndefined()
    expect(parseNumber("")).toBeUndefined()
    expect(parseNumber("nope")).toBeUndefined()
    expect(parseNumber("12abc")).toBeUndefined()
    expect(parseNumber("Infinity")).toBeUndefined()
    expect(parseNumber("-Infinity")).toBeUndefined()
    expect(parseNumber("NaN")).toBeUndefined()
  })

  test("keeps finite numbers Number accepts", () => {
    expect(parseNumber("0")).toBe(0)
    expect(parseNumber(" 8")).toBe(8)
    expect(parseNumber("-3.5")).toBe(-3.5)
    expect(parseNumber("1e2")).toBe(100)
    expect(parseNumber("0x10")).toBe(16)
  })
})

describe("parseBool", () => {
  test("accepts only 1, 0, true, and false", () => {
    expect(parseBool(null)).toBeUndefined()
    expect(parseBool("")).toBeUndefined()
    expect(parseBool("TRUE")).toBeUndefined()
    expect(parseBool("False")).toBeUndefined()
    expect(parseBool("yes")).toBeUndefined()
    expect(parseBool("true")).toBe(true)
    expect(parseBool("1")).toBe(true)
    expect(parseBool("false")).toBe(false)
    expect(parseBool("0")).toBe(false)
  })
})

describe("settingsFromSearchParams", () => {
  test("ignores an empty query and unknown keys", () => {
    expect(settingsFromSearchParams("")).toEqual({})
    expect(settingsFromSearchParams("?nope=1&extra=true")).toEqual({})
  })

  test("drops invalid seed, size, character, and toggles", () => {
    const partial = settingsFromSearchParams(
      "?seed=foo&width=&character=metropolis&trees=TRUE&markings=yes",
    )
    expect(partial.seed).toBeUndefined()
    expect(partial.width).toBeUndefined()
    expect(partial.character).toBeUndefined()
    expect(partial.trees).toBeUndefined()
    expect(partial.mesh).toBeUndefined()
  })

  test("rounds seed and passes a negative width through", () => {
    expect(settingsFromSearchParams("?seed=1.5").seed).toBe(2)
    expect(settingsFromSearchParams("?seed=-1.5").seed).toBe(-1)
    expect(settingsFromSearchParams("?seed=-1.2").seed).toBe(-1)
    expect(settingsFromSearchParams("?width=-4").width).toBe(-4)
  })

  test("uses the first value when a key is repeated", () => {
    expect(settingsFromSearchParams("?seed=3&seed=9").seed).toBe(3)
    expect(settingsFromSearchParams("?trees=0&trees=1").trees).toBe(false)
  })

  test("a single mesh flag does not clear the other defaults", () => {
    expect(settingsFromSearchParams("?markings=0").mesh).toEqual({
      ...DEFAULT_LAB.mesh,
      laneMarkings: false,
    })
    expect(settingsFromSearchParams("?buildings=false&sidewalks=1").mesh).toEqual({
      ...DEFAULT_LAB.mesh,
      buildings: false,
      sidewalks: true,
    })
  })

  test("accepts every catalog character and rejects a different case", () => {
    expect(TOWN_CHARACTERS.length).toBeGreaterThan(0)
    for (const character of TOWN_CHARACTERS) {
      expect(settingsFromSearchParams(`?character=${character}`).character).toBe(character)
    }
    expect(settingsFromSearchParams("?character=City").character).toBeUndefined()
  })
})

describe("mergeSettingsFromUrl", () => {
  test("a blank search is the default lab", () => {
    expect(mergeSettingsFromUrl("")).toEqual(DEFAULT_LAB)
    expect(mergeSettingsFromUrl("?")).toEqual(DEFAULT_LAB)
  })

  test("invalid values leave the defaults in place", () => {
    const merged = mergeSettingsFromUrl("?seed=Infinity&character=nope&trees=yes&width=12abc")
    expect(merged.seed).toBe(DEFAULT_LAB.seed)
    expect(merged.character).toBe(DEFAULT_LAB.character)
    expect(merged.trees).toBe(DEFAULT_LAB.trees)
    expect(merged.width).toBe(DEFAULT_LAB.width)
    expect(merged.mesh).toEqual(DEFAULT_LAB.mesh)
  })

  test("city in the URL replaces knob overrides and forces a cross street", () => {
    expect(TOWN_CHARACTERS).toContain("city")
    const merged = mergeSettingsFromUrl(
      "?character=city&curvy=0&culdesacs=0&density=0&core=0&crossStreet=0",
    )
    const knobs = applyCharacterKnobs("city", { ...DEFAULT_LAB, seed: merged.seed })
    expect(merged.character).toBe("city")
    expect(merged.crossStreet).toBe(true)
    expect(merged.curvy).toBe(knobs.curvy)
    expect(merged.culdesacs).toBe(knobs.culdesacs)
    expect(merged.density).toBe(knobs.density)
    expect(merged.core).toBe(knobs.core)
    expect(merged.curvy).toBe(TOWN_CHARACTER_KNOBS.city.curvy)
    expect(merged.curvy).not.toBe(0)
  })

  test("knob query params stick when no character is set", () => {
    const merged = mergeSettingsFromUrl("?curvy=0.15&density=0.2&crossStreet=0&core=0.4")
    expect(merged.character).toBe(DEFAULT_LAB.character)
    expect(merged.curvy).toBe(0.15)
    expect(merged.density).toBe(0.2)
    expect(merged.crossStreet).toBe(false)
    expect(merged.core).toBe(0.4)
  })
})
