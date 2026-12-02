import { Glass } from "glisse"
import { useGlassLab } from "./glass-style"
import { COMPONENT_SPECIMENS } from "./gallery-specimens"

export function ComponentGallery() {
  const { glass } = useGlassLab()

  return (
    <section id="gallery" className="space-y-4">
      <header>
        <h2 className="text-lg font-semibold tracking-tight">Component gallery</h2>
        <p className="text-sm text-muted-foreground">
          All {COMPONENT_SPECIMENS.length} public exports from glisse@1.0.0, live in the DOM.
        </p>
      </header>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {COMPONENT_SPECIMENS.map((spec) => (
          <li key={spec.name}>
            <Glass
              variant={glass.variant}
              interactive={glass.interactive}
              tint={glass.tint}
              className="flex h-full flex-col gap-3 p-4"
              style={{ borderRadius: 20 }}
            >
              <div>
                <h3 className="text-sm font-semibold">{spec.name}</h3>
                <p className="text-xs text-foreground/80">{spec.blurb}</p>
              </div>
              <div className="min-h-[72px] flex flex-1 items-center">{spec.render()}</div>
            </Glass>
          </li>
        ))}
      </ul>
    </section>
  )
}