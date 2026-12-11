import type { DomTextBackend } from 'ultra-text'

export type ZoomBand = 'sdf-small' | 'slug-large' | 'windfoil-art' | 'auto-mixed' | 'unknown'

export interface RenderPathInputs {
  textBackend: DomTextBackend
  switchableGlyphs: number
  colorGlyphs: number
  shapes: number
  devicePxPerEm: number
  sdfBelowPx: number
}

/** Human-readable path label from real `DomSdf.stats` plus camera-derived px/em (not faked per-glyph). */
export function describeRenderPath(input: RenderPathInputs): { headline: string; zoomBand: ZoomBand; detail: string } {
  const { textBackend, switchableGlyphs, colorGlyphs, shapes, devicePxPerEm, sdfBelowPx } = input

  let zoomBand: ZoomBand = 'unknown'
  if (shapes > 0) {
    zoomBand = 'windfoil-art'
  } else if (textBackend === 'sdf') {
    zoomBand = 'sdf-small'
  } else if (textBackend === 'slug' || textBackend === 'windfoil') {
    zoomBand = devicePxPerEm >= sdfBelowPx ? 'slug-large' : 'sdf-small'
  } else if (textBackend === 'auto' && switchableGlyphs > 0) {
    zoomBand = devicePxPerEm >= sdfBelowPx ? 'slug-large' : 'sdf-small'
    if (colorGlyphs > 0) zoomBand = 'auto-mixed'
  } else if (textBackend === 'auto') {
    zoomBand = devicePxPerEm >= sdfBelowPx ? 'slug-large' : 'sdf-small'
  }

  const headline =
    zoomBand === 'windfoil-art'
      ? 'Windfoil (SVG / emoji layers)'
      : zoomBand === 'sdf-small'
        ? 'SDF atlas (small / distant text)'
        : zoomBand === 'slug-large'
          ? 'Slug / analytic outlines (large zoom)'
          : zoomBand === 'auto-mixed'
            ? 'Auto hybrid + colour glyphs'
            : `Backend: ${textBackend}`

  const detail = [
    `textBackend=${textBackend}`,
    `~${devicePxPerEm.toFixed(0)} device px/em`,
    `sdfBelowPx=${sdfBelowPx}`,
    `glyphs switchable=${switchableGlyphs}`,
    `color=${colorGlyphs}`,
    `shapes=${shapes}`,
  ].join(' · ')

  return { headline, zoomBand, detail }
}

/** Estimate device pixels per em for the capture root from screen projection. */
export function estimateDevicePxPerEm(
  fontSizeCssPx: number,
  worldUnitsPerCssPx: number,
  cameraDistance: number,
  verticalFovRad: number,
  viewportHeightPx: number,
): number {
  if (!(fontSizeCssPx > 0) || !(cameraDistance > 0) || !(viewportHeightPx > 0)) return 0
  const worldFont = fontSizeCssPx * worldUnitsPerCssPx
  const visibleWorldHeight = 2 * Math.tan(verticalFovRad / 2) * cameraDistance
  const worldToScreen = viewportHeightPx / visibleWorldHeight
  return worldFont * worldToScreen
}