import { describe, expect, test } from "bun:test"
import { filterGalleryEntries, type GalleryEntry } from "./gallery-filter"

const SAMPLE: GalleryEntry[] = [
  { file: "example-architecture.html", url: "/a", type: "architecture", variant: "light", stem: "architecture" },
  { file: "example-sequence.html", url: "/b", type: "sequence", variant: "light", stem: "sequence" },
  { file: "example-sankey-dark.html", url: "/c", type: "sankey", variant: "dark", stem: "sankey-dark" },
]

describe("filterGalleryEntries", () => {
  test("filters by diagram type", () => {
    const out = filterGalleryEntries(SAMPLE, "sequence", "")
    expect(out).toHaveLength(1)
    expect(out[0]?.type).toBe("sequence")
  })

  test("searches file stems", () => {
    const out = filterGalleryEntries(SAMPLE, "all", "dark")
    expect(out).toHaveLength(1)
    expect(out[0]?.variant).toBe("dark")
  })

  test("trims and lowercases the query, and lowercases only the file field", () => {
    const entry: GalleryEntry = {
      file: "EXAMPLE-SEQUENCE.HTML",
      url: "/e",
      type: "sequence",
      variant: "Light",
      stem: "Architecture",
    }
    expect(filterGalleryEntries([entry], "all", "architecture")).toEqual([])
    expect(filterGalleryEntries([entry], "all", "light")).toEqual([])
    expect(filterGalleryEntries([entry], "all", "  EXAMPLE-SEQUENCE  ")).toEqual([entry])
  })

  test("a whitespace query keeps every entry, and type plus query both apply", () => {
    expect(filterGalleryEntries(SAMPLE, "all", " \n\t ")).toEqual(SAMPLE)
    expect(filterGalleryEntries(SAMPLE, "heatmap", "sequence")).toEqual([])
    expect(filterGalleryEntries(SAMPLE, "sequence", "dark")).toEqual([])
    const matched = filterGalleryEntries(SAMPLE, "sequence", "  EXAMPLE-SEQUENCE ")
    expect(matched.map((entry) => entry.file)).toEqual(["example-sequence.html"])
  })
})