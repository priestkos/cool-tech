import { describe, expect, test } from "bun:test"
import { convertSvg, DEFAULT_SETTINGS, FRAMEWORK_IDS, parseSvgProps } from "./convert"
import { SAMPLE_SVGS } from "./samples"

const settings = { ...DEFAULT_SETTINGS, componentName: "LabIcon" }

describe("@svgt/core via convertSvg", () => {
  for (const [sampleId, svg] of Object.entries(SAMPLE_SVGS)) {
    for (const framework of FRAMEWORK_IDS) {
      test(`${sampleId} → ${framework}`, () => {
        const result = convertSvg(svg, framework, settings)
        expect(result.ok).toBe(true)
        if (!result.ok) return
        expect(result.code.length).toBeGreaterThan(20)
        expect(result.outputBytes).toBeGreaterThan(0)
        expect(result.inputBytes).toBeGreaterThan(0)
        expect(result.code).toContain("<svg")
        expect(result.suggestedFile.toLowerCase()).toMatch(/lab[-_.]?icon/)
      })
    }
  }

  test("invalid SVG surfaces library error", () => {
    const result = convertSvg("<svg><path", "react", settings)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toMatch(/svg|input|element/i)
  })

  test("typescript toggle changes React output", () => {
    const svg = SAMPLE_SVGS.simpleIcon
    const withTs = convertSvg(svg, "react", { ...settings, typescript: true })
    const withoutTs = convertSvg(svg, "react", { ...settings, typescript: false })
    expect(withTs.ok && withoutTs.ok).toBe(true)
    if (!withTs.ok || !withoutTs.ok) return
    expect(withTs.code).toContain("SVGProps")
    expect(withoutTs.code).not.toContain("SVGProps")
    expect(withoutTs.suggestedFile).toMatch(/\.jsx$/)
  })

  test("dimensions:false removes width/height from react output", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24"><circle r="10" cx="12" cy="12"/></svg>`
    const withDims = convertSvg(svg, "react", { ...settings, keepDimensions: true })
    const withoutDims = convertSvg(svg, "react", { ...settings, keepDimensions: false })
    expect(withDims.ok && withoutDims.ok).toBe(true)
    if (!withDims.ok || !withoutDims.ok) return
    expect(withDims.code).toMatch(/width=/)
    expect(withoutDims.code).not.toMatch(/width=/)
  })
})

describe("parseSvgProps", () => {
  test("blank input is no props", () => {
    expect(parseSvgProps("")).toBeNull()
    expect(parseSvgProps(" \n\t ")).toBeNull()
  })

  test("parses string and null attribute values", () => {
    expect(parseSvgProps('{"className":"lab","title":null}')).toEqual({
      className: "lab",
      title: null,
    })
  })

  test("rejects JSON values that are not objects", () => {
    for (const json of ["[]", "null", "1", '"x"', "true"]) {
      expect(() => parseSvgProps(json)).toThrow("svgProps must be a JSON object")
    }
  })

  test("rejects non-string attribute values", () => {
    expect(() => parseSvgProps('{"a":1}')).toThrow("svgProps.a must be a string or null")
    expect(() => parseSvgProps('{"ok":"x","bad":false}')).toThrow(
      "svgProps.bad must be a string or null",
    )
  })

  test("invalid JSON surfaces the same SyntaxError through convertSvg", () => {
    let syntaxMessage = ""
    try {
      JSON.parse("{")
    } catch (error) {
      expect(error).toBeInstanceOf(SyntaxError)
      syntaxMessage = error instanceof Error ? error.message : ""
    }
    expect(syntaxMessage.length).toBeGreaterThan(0)
    expect(() => parseSvgProps("{")).toThrow(syntaxMessage)

    const tiny = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"></svg>`
    const result = convertSvg(tiny, "react", { ...DEFAULT_SETTINGS, svgPropsJson: "{" })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.message).toBe(syntaxMessage)
  })
})

describe("convertSvg edges", () => {
  test("forwards a data-lab svg prop", () => {
    const result = convertSvg(SAMPLE_SVGS.simpleIcon, "react", {
      ...DEFAULT_SETTINGS,
      svgPropsJson: '{"data-lab":"1"}',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.code).toContain('data-lab="1"')
  })

  test("empty component name falls back to SvgIcon", () => {
    const result = convertSvg(SAMPLE_SVGS.simpleIcon, "react", {
      ...DEFAULT_SETTINGS,
      componentName: "",
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.suggestedFile).toMatch(/svgicon/i)
  })

  test("whitespace component name is passed through", () => {
    const result = convertSvg(SAMPLE_SVGS.simpleIcon, "react", {
      ...DEFAULT_SETTINGS,
      componentName: "   ",
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    // "   " is truthy, so it is forwarded. fileName still emits SvgIcon.tsx.
    expect(result.suggestedFile).toBe("SvgIcon.tsx")
  })

  test("trimWhitespace keeps a leading-whitespace svg valid", () => {
    const result = convertSvg(` \n\t${SAMPLE_SVGS.simpleIcon}`, "react", {
      ...DEFAULT_SETTINGS,
      trimWhitespace: true,
    })
    expect(result.ok).toBe(true)
  })

  test("expandProps start places the props spread before xmlns", () => {
    const svg = SAMPLE_SVGS.simpleIcon
    const defaults = convertSvg(svg, "react", DEFAULT_SETTINGS)
    const started = convertSvg(svg, "react", { ...DEFAULT_SETTINGS, expandProps: "start" })
    expect(defaults.ok && started.ok).toBe(true)
    if (!defaults.ok || !started.ok) return
    expect(started.code).not.toBe(defaults.code)
    expect(started.code).toContain("{...props}\n    xmlns=")
  })

  test("exportType directly exports a const instead of default", () => {
    const svg = SAMPLE_SVGS.simpleIcon
    const defaults = convertSvg(svg, "react", DEFAULT_SETTINGS)
    const direct = convertSvg(svg, "react", { ...DEFAULT_SETTINGS, exportType: "directly" })
    expect(defaults.ok && direct.ok).toBe(true)
    if (!defaults.ok || !direct.ok) return
    expect(direct.code).not.toBe(defaults.code)
    expect(direct.code).toContain("export const ForgeIcon")
    expect(direct.code).not.toContain("export default")
  })

  test("multibyte svg reports UTF-8 input bytes", () => {
    const svg = SAMPLE_SVGS.simpleIcon.replace("none", "é")
    const result = convertSvg(svg, "react", DEFAULT_SETTINGS)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.inputBytes).toBe(new TextEncoder().encode(svg).byteLength)
    expect(result.inputBytes).toBeGreaterThan(svg.length)
  })
})