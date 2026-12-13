import { describe, expect, test } from "bun:test"
import { loadForma } from "forma-3d"
import { withFaceHighlight } from "./face-highlight"
import { presetBySlug } from "./presets"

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
    const engine = await loadForma()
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
})