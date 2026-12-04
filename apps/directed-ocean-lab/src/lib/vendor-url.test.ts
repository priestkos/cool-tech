import { describe, expect, test } from "bun:test"
import { buildVendorOceanUrl, parseVendorOceanUrl } from "./vendor-url"

describe("buildVendorOceanUrl", () => {
  test("default path", () => {
    expect(buildVendorOceanUrl()).toBe("/vendor/directed-ocean/index.html")
  })

  test("webgl2 backend", () => {
    expect(buildVendorOceanUrl({ backend: "webgl2" })).toBe(
      "/vendor/directed-ocean/index.html?backend=webgl2",
    )
  })

  test("hide query", () => {
    expect(buildVendorOceanUrl({ hide: ["barge", "island"] })).toBe(
      "/vendor/directed-ocean/index.html?hide=barge%2Cisland",
    )
  })

  test("combined", () => {
    expect(buildVendorOceanUrl({ backend: "webgl2", hide: ["foam", "buoy"] })).toBe(
      "/vendor/directed-ocean/index.html?backend=webgl2&hide=foam%2Cbuoy",
    )
  })
})

describe("parseVendorOceanUrl", () => {
  test("round-trip", () => {
    const href = buildVendorOceanUrl({ backend: "webgl2", hide: ["barge"] })
    expect(parseVendorOceanUrl(href)).toEqual({ backend: "webgl2", hide: ["barge"] })
  })

  test("ignores unknown hide tokens", () => {
    expect(parseVendorOceanUrl("/vendor/directed-ocean/index.html?hide=barge,foo,island")).toEqual({
      hide: ["barge", "island"],
    })
  })
})