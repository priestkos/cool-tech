import { describe, expect, test } from 'bun:test'
import { getTemplate } from './templates'
import { htmlForPreview, parseCompositionMeta, validateComposition } from './composition'

describe('composition helpers', () => {
  test('starter templates validate', () => {
    for (const t of ['title-card', 'kinetic-quote', 'product-launch'] as const) {
      const html = getTemplate(t).html
      const v = validateComposition(html)
      expect(v.ok).toBe(true)
      const meta = parseCompositionMeta(html)
      expect(meta.compositionId).toBe(t)
      expect(meta.duration).toBeGreaterThan(4)
    }
  })

  test('flags missing composition id', () => {
    const v = validateComposition('<html><body></body></html>')
    expect(v.ok).toBe(false)
    expect(v.issues.some((i) => i.includes('composition-id'))).toBe(true)
  })

  test('rewrites relative gsap sources onto the vite base', () => {
    const base = import.meta.env.BASE_URL ?? '/'
    const html =
      '<script src="./gsap.min.js"></script><script src=\'./gsap.min.js\'></script><script src="./other.js"></script>'
    expect(htmlForPreview(html)).toBe(
      `<script src="${base}vendor/gsap.min.js"></script><script src="${base}vendor/gsap.min.js"></script><script src="./other.js"></script>`,
    )
    expect(htmlForPreview('<script src="./gsap.min.js"></script>', '/custom/gsap.min.js')).toBe(
      '<script src="/custom/gsap.min.js"></script>',
    )
  })
})
