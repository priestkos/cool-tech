import { describe, expect, test } from 'bun:test'
import { repairReceiptFromArchify } from './repair-receipt.ts'

describe('repairReceiptFromArchify', () => {
  test('maps failing validate receipt', () => {
    const view = repairReceiptFromArchify({
      ok: false,
      stage: 'render',
      error: 'Route overlap',
      diagnostics: [
        { code: 'route/overlap', severity: 'error', message: 'Edge crosses node', supportedFixes: ['move node'] },
      ],
    })
    expect(view.ok).toBe(false)
    expect(view.headline).toBe('Route overlap')
    expect(view.diagnostics).toHaveLength(1)
    expect(view.diagnostics[0]?.code).toBe('route/overlap')
  })
})