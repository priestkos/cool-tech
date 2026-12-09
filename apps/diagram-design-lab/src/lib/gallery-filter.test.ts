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
})