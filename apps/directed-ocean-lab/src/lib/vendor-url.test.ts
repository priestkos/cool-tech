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

  test("empty hide list omits the query", () => {
    expect(buildVendorOceanUrl({ hide: [] })).toBe("/vendor/directed-ocean/index.html")
  })

  test("hide island then foam", () => {
    expect(buildVendorOceanUrl({ hide: ["island", "foam"] })).toBe(
      "/vendor/directed-ocean/index.html?hide=island%2Cfoam",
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

  test("unknown backend values produce an empty query", () => {
    expect(parseVendorOceanUrl("?backend=webgpu")).toEqual({})
    expect(parseVendorOceanUrl("?backend=WEBGL2")).toEqual({})
  })

  test("empty or unknown hide lists produce an empty query", () => {
    expect(parseVendorOceanUrl("?hide=")).toEqual({})
    expect(parseVendorOceanUrl("?hide=foo")).toEqual({})
  })

  test("repeated known hide ids are kept and unknown tokens drop", () => {
    expect(parseVendorOceanUrl("?hide=barge,barge,foo")).toEqual({ hide: ["barge", "barge"] })
  })

  test("all four hide ids stay in order", () => {
    expect(parseVendorOceanUrl("?hide=foam,buoy,barge,island")).toEqual({
      hide: ["foam", "buoy", "barge", "island"],
    })
  })

  test("leading space makes a hide token unknown", () => {
    expect(parseVendorOceanUrl("?hide=%20barge,island")).toEqual({ hide: ["island"] })
  })

  test("the first backend parameter wins", () => {
    expect(parseVendorOceanUrl("?backend=webgl2&backend=webgpu&zoom=1")).toEqual({
      backend: "webgl2",
    })
  })

  test("absolute urls still yield the vendor query", () => {
    expect(
      parseVendorOceanUrl("http://evil.example/vendor/directed-ocean/index.html?backend=webgl2&hide=buoy"),
    ).toEqual({ backend: "webgl2", hide: ["buoy"] })
  })
})