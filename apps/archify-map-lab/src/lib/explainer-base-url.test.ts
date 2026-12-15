import { describe, expect, test } from 'bun:test'
import { checkExplainerHtml } from '../../vendor/archify/explainer/check.mjs'

type Diagnostic = { code?: string; message?: string }

function page(baseHref: string): string {
  return `<!doctype html><html data-archify-artifact="explainer"><head><base href="${baseHref}"></head><body><a id="ok" href="#missing-panel">go</a></body></html>`
}

function unresolved(html: string): Diagnostic[] {
  const result = checkExplainerHtml(html) as { diagnostics: Diagnostic[] }
  return result.diagnostics.filter((item) => item.code === 'explainer/unresolved-reference')
}

describe('explainer base URL protocols', () => {
  test('javascript, vbscript, and data bases do not swallow same-document anchor checks', () => {
    for (const href of ['javascript:alert(1)', 'vbscript:msgbox(1)', 'data:text/html,hi']) {
      const misses = unresolved(page(href))
      expect(misses.some((item) => item.message?.includes('#missing-panel'))).toBe(true)
    }
  })

  test('an https base is accepted and is not reported as a missing anchor', () => {
    expect(unresolved(page('https://cdn.example/explainer/'))).toEqual([])
  })
})
