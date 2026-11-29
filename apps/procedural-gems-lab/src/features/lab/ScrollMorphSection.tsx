import { useEffect, useRef, useState } from "react"
import { isSupported, mountGem } from "procedural-gems/dom"
import { Badge } from "@/components/ui/badge"

export function ScrollMorphSection() {
  const targetRef = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    const target = targetRef.current
    if (!target) return
    if (!isSupported()) {
      setMounted(false)
      return
    }
    const handle = mountGem(target, {
      stops: [
        { species: "quartz", shape: "double", seed: 3 },
        { species: "amethyst", shape: "brilliant", seed: 7 },
        { species: "ruby", shape: "oval", seed: 11 },
        { species: "emerald", shape: "step", seed: 19 },
      ],
      progress: "element",
      spin: 0.18,
      float: 0.4,
      quality: "high",
      environment: "studio",
    })
    setMounted(handle !== null)
    return () => handle?.dispose()
  }, [])

  return (
    <section className="relative w-full" aria-labelledby="morph-heading" id="scroll-morph">
      <div className="mx-auto max-w-3xl px-3 pb-6 pt-2 text-center md:px-4">
        <h2 id="morph-heading" className="text-lg font-semibold tracking-tight">
          Scroll morph showcase
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Real <code className="text-[10px]">mountGem</code> with <code className="text-[10px]">stops</code>{" "}
          — progress tracks this element through the viewport (
          <code className="text-[10px]">progress: &apos;element&apos;</code>).
        </p>
        <Badge variant="secondary" className="mt-2">
          {mounted ? "WebGL2 morph active" : "CSS fallback (no WebGL2)"}
        </Badge>
      </div>

      <div className="relative h-[200vh]">
        <div className="sticky top-[4.5rem] flex h-[min(72vh,560px)] w-full items-center justify-center px-3 md:top-16 md:px-4">
          <div
            ref={targetRef}
            className={`relative size-[min(85vw,420px)] max-h-full overflow-hidden rounded-2xl border bg-background/60 shadow-lg ${
              mounted ? "" : "morph-fallback"
            }`}
            aria-label="Scroll-driven gem morph: quartz to amethyst to ruby to emerald"
          >
            {!mounted && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 text-center text-xs text-foreground/80">
                Decorative CSS only — WebGL2 unavailable
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}