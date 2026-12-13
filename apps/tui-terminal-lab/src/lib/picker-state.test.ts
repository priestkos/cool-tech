import { describe, expect, test } from "bun:test"
import { filterPickerItems, PICKER_CATALOG } from "./picker-state.ts"

describe("filterPickerItems", () => {
  test("returns every catalog label for an empty or whitespace query", () => {
    const items = filterPickerItems(PICKER_CATALOG, " \n\t ")
    expect(items.map((item) => item.label)).toEqual([...PICKER_CATALOG])
    expect(items.every((item) => item.value === item.label)).toBe(true)
  })

  test("trims and matches case-insensitively", () => {
    expect(filterPickerItems(PICKER_CATALOG, "  GrApE ")).toEqual([{ value: "Grape", label: "Grape" }])
  })

  test("returns an empty list when nothing matches", () => {
    expect(filterPickerItems(PICKER_CATALOG, "zzz")).toEqual([])
  })
})
