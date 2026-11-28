import { describe, expect, it } from "bun:test"
import engine from "../upstream/inkworks-kit/js/mechanisms/engine.js"
import pump from "../upstream/inkworks-kit/js/mechanisms/pump.js"
import starter from "../upstream/inkworks-kit/js/mechanisms/starter.js"

const REQUIRED = [
  "id",
  "meta",
  "cycle",
  "phases",
  "instances",
  "driver",
  "speeds",
  "view",
  "build",
] as const

const modules = [
  { name: "engine", mod: engine },
  { name: "pump", mod: pump },
  { name: "starter", mod: starter },
]

describe("mechanism modules", () => {
  for (const { name, mod } of modules) {
    it(`${name} exports documented fields`, () => {
      for (const key of REQUIRED) {
        expect(mod[key as keyof typeof mod]).toBeDefined()
      }
      expect(typeof mod.build).toBe("function")
    })
  }

  it("engine cycle is 720 with 1-3-4-2 offsets", () => {
    expect(engine.cycle).toBe(720)
    expect(engine.instances.offset).toEqual([0, 540, 180, 360])
  })
})