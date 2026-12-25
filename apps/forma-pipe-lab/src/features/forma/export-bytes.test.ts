import { describe, expect, test } from "bun:test"
import { loadSculta } from "sculta-3d"
import { exportFromSession } from "./export-bytes"
import { presetBySlug } from "./presets"

describe("mesh export bytes", () => {
  test("glb stl 3mf and step exports are non-empty", async () => {
    const engine = await loadSculta()
    const session = engine.createSession()
    try {
      session.eval(presetBySlug("bracket").code, { strict: true })
      for (const format of ["glb", "stl", "3mf", "step"] as const) {
        const bytes = exportFromSession(session, format)
        expect(bytes.byteLength).toBeGreaterThan(128)
      }
    } finally {
      session.free()
    }
  })
})