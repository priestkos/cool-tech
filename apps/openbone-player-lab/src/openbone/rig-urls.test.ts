import { describe, expect, test } from "bun:test"
import { RIGS } from "./rigs"

describe("rig urls", () => {
  test("example sources stay under the vite base", () => {
    const base = import.meta.env.BASE_URL ?? "/"
    for (const rig of Object.values(RIGS)) {
      expect(rig.src).toBe(`${base}examples/${rig.id}.obone`)
    }
  })
})
