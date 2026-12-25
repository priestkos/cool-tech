import { describe, expect, test } from "bun:test"
import { loadSculta } from "sculta-3d"
import { listTagKeys, stripFaceHighlight, withFaceHighlight } from "./face-highlight"
import { presetBySlug } from "./presets"

const HIGHLIGHT_MAT =
  'mat("_lab_highlight", color=(1.0, 0.55, 0.12), metallic=0.15, roughness=0.35, faces='

describe("face highlight helper", () => {
  test("appends mat faces selector after full mug pipe chain", () => {
    const code = withFaceHighlight(presetBySlug("mug").code, "top_rim")
    expect(code).toContain('faces=top_rim')
    expect(code).toContain('terracotta')
    expect(code.indexOf("terracotta")).toBeLessThan(code.indexOf("_lab_highlight"))
  })

  test("highlighted script still evaluates strict", async () => {
    const base = presetBySlug("enclosure").code
    const highlighted = withFaceHighlight(base, "sides")
    const engine = await loadSculta()
    const run = (script: string) => {
      const session = engine.createSession()
      try {
        session.eval(script, { strict: true })
        return session.exportBytes("glb")
      } finally {
        session.free()
      }
    }
    const glb = run(highlighted)
    expect(glb.byteLength).toBeGreaterThan(100)
    const session = engine.createSession()
    try {
      const obs = session.eval(highlighted, { strict: true })
      expect(obs.ok).toBe(true)
      expect(obs.text).toContain("WT=ok")
    } finally {
      session.free()
    }
  })

  test("null selector strips an existing highlight and does not add one", () => {
    const highlighted = withFaceHighlight("mug = cup(1)", "top")
    expect(stripFaceHighlight(highlighted)).toBe("mug = cup(1)")
    expect(withFaceHighlight(highlighted, null)).toBe("mug = cup(1)")
    expect(withFaceHighlight(highlighted, null).includes("_lab_highlight")).toBe(false)
  })

  test("applying a selector twice keeps a single highlight", () => {
    const once = withFaceHighlight("mug = cup(1)", "top")
    const twice = withFaceHighlight(once, "top")
    expect(twice).toBe(once)
    expect(twice.match(/_lab_highlight/g)).toHaveLength(1)
  })

  test("a script with no assignment appends the highlight to the whole string", () => {
    expect(withFaceHighlight("box(1, 1, 1)", "front")).toBe(`box(1, 1, 1) | ${HIGHLIGHT_MAT}front)`)
    expect(withFaceHighlight("  box(1)  ", "front")).toBe(`  box(1) | ${HIGHLIGHT_MAT}front)`)
    expect(withFaceHighlight("# note\nbox(1)\n", "front")).toBe(`# note\nbox(1) | ${HIGHLIGHT_MAT}front)`)
  })

  test("listTagKeys sorts keys with localeCompare", () => {
    expect(listTagKeys(undefined)).toEqual([])
    expect(listTagKeys({ zeta: 1, alpha: 2, mid: 3 })).toEqual(["alpha", "mid", "zeta"])
  })
})