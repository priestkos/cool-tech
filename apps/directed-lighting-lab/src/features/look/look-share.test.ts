import { describe, expect, test } from "bun:test"
import {
  buildLookShareUrl,
  decodeLookFromParam,
  encodeLookToParam,
  formatHour,
  LOOK_THEMES,
  parseLookSearchParam,
  validateLookPreset,
} from "./look-share"

describe("look share helpers", () => {
  test("every theme validates", () => {
    for (const id of Object.keys(LOOK_THEMES)) {
      expect(validateLookPreset(LOOK_THEMES[id])).toEqual({ valid: true, errors: [] })
    }
  })

  test("theme id round-trip in search", () => {
    const parsed = parseLookSearchParam("?look=golden-hour")
    expect(parsed.themeId).toBe("golden-hour")
    expect(parsed.preset?.name).toBe("Golden Hour")
  })

  test("encoded preset round-trip", () => {
    const exported = LOOK_THEMES["studio-neutral"]
    const param = encodeLookToParam(exported)
    const decoded = decodeLookFromParam(param)
    expect(decoded?.name).toBe(exported.name)
    expect(decoded?.hour).toBe(exported.hour)
    const fromUrl = parseLookSearchParam(`?look=${param}`)
    expect(fromUrl.preset?.name).toBe(exported.name)
  })

  test("buildLookShareUrl sets look param", () => {
    const url = buildLookShareUrl("https://example.com/lab/", LOOK_THEMES["desert-cinema"])
    const u = new URL(url)
    expect(u.searchParams.get("look")).toBeTruthy()
    expect(decodeLookFromParam(u.searchParams.get("look"))?.name).toBe("Desert Cinema")
  })

  test("invalid param decodes to null", () => {
    expect(decodeLookFromParam("not-valid-base64!!!")).toBeNull()
    expect(parseLookSearchParam("?look=not-valid-base64!!!").preset).toBeNull()
  })

  test("formatHour locks clock strings including negative and non-finite hours", () => {
    expect(formatHour(0)).toBe("00:00")
    expect(formatHour(13.5)).toBe("13:30")
    expect(formatHour(23.99)).toBe("23:59")
    expect(formatHour(24)).toBe("00:00")
    expect(formatHour(24.5)).toBe("00:30")
    expect(formatHour(1.999)).toBe("01:59")
    expect(formatHour(-1.5)).toBe("-2:-30")
    expect(formatHour(-0.25)).toBe("-1:-15")
    expect(formatHour(-0)).toBe("00:00")
    expect(formatHour(Number.NaN)).toBe("NaN:NaN")
    expect(formatHour(Number.POSITIVE_INFINITY)).toBe("NaN:NaN")
  })

  test("parseLookSearchParam ignores empty and unknown look values", () => {
    for (const search of ["", "?foo=1", "?look="]) {
      expect(parseLookSearchParam(search)).toEqual({ themeId: null, preset: null })
    }
    expect(parseLookSearchParam("?look=nope")).toEqual({ themeId: null, preset: null })
    expect(parseLookSearchParam("?look=Golden-Hour")).toEqual({ themeId: null, preset: null })
  })

  test("parseLookSearchParam accepts a look param without a leading question mark", () => {
    const parsed = parseLookSearchParam("look=golden-hour")
    expect(parsed.themeId).toBe("golden-hour")
    expect(parsed.preset?.name).toBe("Golden Hour")
  })

  test("parseLookSearchParam keeps the first look value", () => {
    const parsed = parseLookSearchParam("?look=golden-hour&look=studio-neutral")
    expect(parsed.themeId).toBe("golden-hour")
    expect(parsed.preset?.name).toBe("Golden Hour")
  })

  test("buildLookShareUrl replaces look and keeps other query params", () => {
    const url = buildLookShareUrl(
      "https://example.com/lab/?stay=1&look=old",
      LOOK_THEMES["golden-hour"],
    )
    const parsed = new URL(url)
    expect(parsed.searchParams.get("stay")).toBe("1")
    expect(parsed.searchParams.get("look")).not.toBe("old")
    expect(decodeLookFromParam(parsed.searchParams.get("look"))?.name).toBe("Golden Hour")
  })

  test("validateLookPreset rejects non-objects and a wrong version", () => {
    for (const preset of [null, [], "x"]) {
      expect(validateLookPreset(preset)).toEqual({
        valid: false,
        errors: ["Preset must be a plain object."],
      })
    }
    expect(validateLookPreset({ version: 1 })).toEqual({ valid: true, errors: [] })
    expect(validateLookPreset({ version: 1, extra: true, name: "n".repeat(200) })).toEqual({
      valid: true,
      errors: [],
    })
    expect(validateLookPreset({ version: 2 })).toEqual({
      valid: false,
      errors: ["version must be 1."],
    })
  })

  test("validateLookPreset checks hour range and weather enum only", () => {
    expect(validateLookPreset({ version: 1, hour: -1 })).toEqual({
      valid: false,
      errors: ["hour must be a number in [0, 24]."],
    })
    expect(validateLookPreset({ version: 1, hour: 24 })).toEqual({ valid: true, errors: [] })
    expect(validateLookPreset({ version: 1, hour: Number.NaN })).toEqual({
      valid: false,
      errors: ["hour must be a number in [0, 24]."],
    })
    expect(validateLookPreset({ version: 1, weather: "tornado" })).toEqual({
      valid: false,
      errors: ["weather must be one of: haze, light, clear, blue."],
    })
  })

  test("decodeLookFromParam round-trips a minimal preset and drops invalid ones", () => {
    const encoded = encodeLookToParam({ version: 1, hour: 3 })
    expect(decodeLookFromParam(encoded)?.hour).toBe(3)
    expect(decodeLookFromParam(encodeLookToParam({ version: 2 }))).toBeNull()
    expect(decodeLookFromParam("")).toBeNull()
  })
})