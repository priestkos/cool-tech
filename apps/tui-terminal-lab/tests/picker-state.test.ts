import { describe, expect, test } from "bun:test"
import { filterPickerItems, PICKER_CATALOG } from "../src/lib/picker-state.ts"

describe("filterPickerItems", () => {
  test("returns all items for empty query", () => {
    const items = filterPickerItems(PICKER_CATALOG, "")
    expect(items).toHaveLength(PICKER_CATALOG.length)
    expect(items[0]?.value).toBe("Apple")
  })

  test("filters case-insensitively", () => {
    const items = filterPickerItems(PICKER_CATALOG, "ap")
    expect(items.map((i) => i.value)).toEqual(["Apple", "Apricot", "Grape"])
  })

  test("trims query whitespace", () => {
    expect(filterPickerItems(PICKER_CATALOG, "  kiwi  ").map((i) => i.value)).toEqual(["Kiwi"])
  })
})