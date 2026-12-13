import { describe, expect, test } from "bun:test"
import { HERO_SECTIONS, getSection, isSectionId } from "./sections"

describe("hero section list", () => {
  test("exposes at least three gallery heroes", () => {
    expect(HERO_SECTIONS.length).toBeGreaterThanOrEqual(3)
  })

  test("each section maps to workflow + patterns", () => {
    for (const section of HERO_SECTIONS) {
      expect(section.skillPatterns.length).toBeGreaterThan(0)
      expect(section.workflowStepId).toBeTruthy()
    }
  })

  test("getSection is exhaustive", () => {
    expect(getSection("noir-glass").title).toContain("Noir")
    expect(isSectionId("scroll-stage")).toBe(true)
  })
})