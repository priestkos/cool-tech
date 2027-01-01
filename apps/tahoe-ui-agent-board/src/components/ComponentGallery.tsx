import { useState } from "react"
import { ScrollArea } from "@/components/tahoeui/ui/scroll-area"
import { GallerySection } from "@/gallery/gallery-section"
import { GALLERY_SECTIONS } from "@/gallery/sections"

export function ComponentGallery() {
  const [active, setActive] = useState(GALLERY_SECTIONS[0]?.id ?? "button")

  return (
    <div data-testid="component-gallery" className="grid gap-4 lg:grid-cols-[12rem_minmax(0,1fr)]">
      <nav aria-label="Components" className="lg:sticky lg:top-4 lg:self-start">
        <ScrollArea className="max-h-[70vh] rounded-xl border border-border/60 p-2">
          <ul className="flex flex-col gap-0.5">
            {GALLERY_SECTIONS.map((section) => (
              <li key={section.id}>
                <button
                  type="button"
                  data-testid={`nav-${section.id}`}
                  onClick={() => setActive(section.id)}
                  className={
                    active === section.id
                      ? "w-full rounded-lg bg-[var(--hover)] px-2 py-1.5 text-left text-subtitle font-medium"
                      : "w-full rounded-lg px-2 py-1.5 text-left text-subtitle text-muted-foreground hover:bg-[var(--hover)]"
                  }
                >
                  {section.title}
                </button>
              </li>
            ))}
          </ul>
        </ScrollArea>
      </nav>
      <div className="space-y-4">
        {GALLERY_SECTIONS.filter((section) => section.id === active).map((section) => (
          <GallerySection key={section.id} section={section} />
        ))}
      </div>
    </div>
  )
}