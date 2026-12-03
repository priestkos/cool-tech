import { describe, expect, test } from "bun:test"
import {
  buildLookShareUrl,
  decodeLookFromParam,
  encodeLookToParam,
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
})