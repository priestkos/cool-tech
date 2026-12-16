export type BackdropId = "photo" | "aurora" | "stripes"

function publicUrl(path: string): string {
  const rel = path.startsWith("/") ? path.slice(1) : path
  return `${import.meta.env.BASE_URL ?? "/"}${rel}`
}

export type BackdropOption = {
  id: BackdropId
  label: string
  className?: string
  imageUrl?: string
}

export const BACKDROPS: BackdropOption[] = [
  {
    id: "photo",
    label: "Lab bokeh",
    imageUrl: publicUrl("backdrops/lab-bokeh.jpg"),
  },
  {
    id: "aurora",
    label: "Aurora gradient",
    className: "backdrop-aurora",
  },
  {
    id: "stripes",
    label: "Color stripes",
    className: "backdrop-stripes",
  },
]

export function backdropById(id: BackdropId): BackdropOption {
  const found = BACKDROPS.find((b) => b.id === id)
  if (!found) return BACKDROPS[0]
  return found
}