import type { AspectRatio } from './catalog'
import { isAllowedStyleId } from './catalog'

export type DemoUrlParams = {
  baseUrl: string
  styleId: string
  aspect: AspectRatio
  hud?: boolean
  capture?: boolean
}

/** Build a same-origin demo path only from allowlisted style ids (CodeQL-safe iframe src). */
export function buildDemoPagePath({
  baseUrl,
  styleId,
  aspect,
  hud = false,
  capture = true,
}: DemoUrlParams): string | null {
  if (!isAllowedStyleId(styleId)) return null
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  const params = new URLSearchParams()
  if (capture) params.set('capture', '1')
  if (!hud) params.set('hud', '0')
  if (aspect === '9:16') params.set('aspect', '9:16')
  const qs = params.toString()
  return `${base}vendor/explainer-video/demos/${styleId}/index.html${qs ? `?${qs}` : ''}`
}