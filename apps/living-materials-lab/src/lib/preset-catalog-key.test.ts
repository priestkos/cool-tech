import { describe, expect, test } from "bun:test"
import { presetNameToCatalogKey } from "./preset-catalog-key.ts"

const rows = [
  { key: "jade", type: "scales", preset: "jade" },
  { key: "crystal/quartz", type: "crystal", preset: "quartz" },
]

describe("presetNameToCatalogKey", () => {
  test("maps qualified fallback to bare catalog key", () => {
    expect(presetNameToCatalogKey(rows, "scales", "scales/jade")).toBe("jade")
  })

  test("keeps matching catalog key", () => {
    expect(presetNameToCatalogKey(rows, "crystal", "crystal/quartz")).toBe("crystal/quartz")
  })
})