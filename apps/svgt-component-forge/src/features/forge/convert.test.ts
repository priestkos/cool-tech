import { describe, expect, test } from "bun:test"
import { convertSvg, DEFAULT_SETTINGS, FRAMEWORK_IDS } from "./convert"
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