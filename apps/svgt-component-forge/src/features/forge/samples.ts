/** Bundled SVG fixtures for the lab — cover simple, compound, gradients, and inline styles. */
export const SAMPLE_SVGS = {
  simpleIcon: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
  <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83"/>
</svg>`,
  multiPathLogo: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <rect width="64" height="64" rx="12" fill="#0f766e"/>
  <path fill="#ecfdf5" d="M18 40V24l6-8 6 8v16h-4V28l-2-3-2 3v12z"/>
  <path fill="#5eead4" d="M34 40V22h4v18zm8 0V30l4-6 4 6v10h-4V32l-2-2-2 2v8z"/>
</svg>`,
  gradientIds: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
  <defs>
    <linearGradient id="forge-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#6366f1"/>
      <stop offset="100%" stop-color="#ec4899"/>
    </linearGradient>
    <clipPath id="forge-clip"><circle cx="50" cy="50" r="40"/></clipPath>
  </defs>
  <rect width="100" height="100" fill="url(#forge-grad)" clip-path="url(#forge-clip)"/>
  <circle cx="50" cy="50" r="24" fill="white" fill-opacity="0.25"/>
</svg>`,
  inlineStyles: `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
  <g style="stroke: #1e293b; stroke-width: 2; fill: none;">
    <rect x="6" y="6" width="36" height="36" rx="4" style="fill: #f8fafc;"/>
    <path d="M14 32 L24 16 L34 32" style="stroke-linecap: round; stroke-linejoin: round;"/>
  </g>
</svg>`,
} as const

export type SampleId = keyof typeof SAMPLE_SVGS

export const SAMPLE_LABELS: Record<SampleId, string> = {
  simpleIcon: "Simple icon",
  multiPathLogo: "Multi-path logo",
  gradientIds: "Gradients & ids",
  inlineStyles: "Inline styles",
}