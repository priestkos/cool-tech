import { describe, expect, test } from "bun:test"
import { loadSculta } from "sculta-3d"
import { PIPE_PRESETS } from "./presets"

describe("pipe presets", () => {
  test.each(PIPE_PRESETS.map((p) => [p.slug, p.code] as const))(
    "%s evaluates under strict mode",
    async (_slug, code) => {
      const engine = await loadSculta()
      const session = engine.createSession()
      try {
        const obs = session.eval(code, { strict: true, dialect: "pipe" })
        expect(obs.ok).toBe(true)
        const inv = session.invariants()
        expect(inv.watertight).toBe(true)
        expect(inv.non_manifold_edges).toBe(0)
      } finally {
        session.free()
      }
    }
  )
})