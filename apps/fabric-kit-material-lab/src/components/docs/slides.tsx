
import * as React from "react";
import { Carousel } from "./carousel-engine";

/**
 * A component's variations, one per screen, switched by the dot tabs under
 * them (← → too, or a sideways drag). Each child is one variation.
 */
export function Slides({ labels, children, onChange }: { labels: string[]; children: React.ReactNode[]; onChange?: (i: number) => void }) {
  const slides = React.useRef<HTMLDivElement>(null);
  const dots = React.useRef<HTMLDivElement>(null);
  // called when another variation shows (and as a drag begins)
  const changed = React.useRef(onChange);
  React.useEffect(() => { changed.current = onChange; });
  React.useEffect(() => {
    const c = new Carousel(slides.current, dots.current, { onChange: (i: number) => changed.current?.(i) });
    return () => c.destroy?.();
  }, []);
  return (
    <>
      <div ref={slides} className="docs-slides" aria-roledescription="carousel">
        <div className="docs-track">
          {children.map((child, i) => (
            <section key={labels[i]} className="docs-slide" role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${labels.length}: ${labels[i].toLowerCase()}`} inert={i > 0}>
              {child}
            </section>
          ))}
        </div>
      </div>
      <div ref={dots} className="docs-dots" role="tablist">
        {labels.map((l, i) => (
          <button key={l} className="docs-dot" type="button" role="tab" aria-selected={i === 0} aria-label={l} tabIndex={i === 0 ? 0 : -1} />
        ))}
      </div>
    </>
  );
}

/** One variation. The dot tabs carry the names (from <Slides labels>); `showLabel` also prints the name, dim, above it. */
export function Variant({ label, showLabel = false, children }: { label: string; showLabel?: boolean; children: React.ReactNode }) {
  return (
    <div className="docs-variant">
      {showLabel && <span className="docs-variant__label">{label}</span>}
      {children}
    </div>
  );
}
