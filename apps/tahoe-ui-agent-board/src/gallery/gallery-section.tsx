import { Elevated } from "@/components/tahoeui/lib/elevated"
import type { GallerySectionDef } from "@/gallery/sections"

export function GallerySection({ section }: { section: GallerySectionDef }) {
  const Demo = section.Demo
  return (
    <Elevated offset={2} className="space-y-3 p-4" data-testid={`gallery-${section.id}`}>
      <hgroup>
        <h2 className="text-reading font-medium">{section.title}</h2>
        <p className="text-muted-foreground text-subtitle">{section.blurb}</p>
      </hgroup>
      <Demo />
    </Elevated>
  )
}