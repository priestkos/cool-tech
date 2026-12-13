/** SVG fractal noise at low opacity (surfaces-and-buttons.md / craft.md grain). */
export function GrainOverlay() {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 z-20 h-full w-full opacity-[0.08] mix-blend-soft-light"
    >
      <filter id="ms-grain">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.8"
          numOctaves="4"
          stitchTiles="stitch"
        />
      </filter>
      <rect width="100%" height="100%" filter="url(#ms-grain)" />
    </svg>
  )
}