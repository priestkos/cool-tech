import type { DiagramType } from "@/lib/diagram-types"

export type GalleryEntry = {
  file: string
  url: string
  type: string
  variant: string
  stem: string
}

export function filterGalleryEntries(
  entries: GalleryEntry[],
  typeFilter: DiagramType | "all",
  query: string,
): GalleryEntry[] {
  const q = query.trim().toLowerCase()
  return entries.filter((e) => {
    if (typeFilter !== "all" && e.type !== typeFilter) return false
    if (!q) return true
    return (
      e.type.includes(q) ||
      e.stem.includes(q) ||
      e.file.toLowerCase().includes(q) ||
      e.variant.includes(q)
    )
  })
}