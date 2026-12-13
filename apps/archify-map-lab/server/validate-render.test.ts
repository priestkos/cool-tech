import { describe, expect, test } from 'bun:test'
import { validateAndRender } from './archify-service.ts'

const LIMIT = 512 * 1024

async function failure(source: string): Promise<string> {
  const result = await validateAndRender(source)
  expect(result.ok).toBe(false)
  if (result.ok) return ''
  return result.error
}

describe('validateAndRender input bounds', () => {
  test('rejects more than 512 KB by byte length before parsing', async () => {
    const unit = '😀'
    const raw = unit.repeat(Math.floor(LIMIT / unit.length))
    expect(raw.length).toBeLessThanOrEqual(LIMIT)
    expect(new TextEncoder().encode(raw).byteLength).toBeGreaterThan(LIMIT)
    expect(await failure(raw)).toBe('Source exceeds 512 KB limit')
  })

  test('treats exactly 512 KB of non-JSON as a parse error', async () => {
    expect(await failure('x'.repeat(LIMIT))).toBe('Invalid JSON')
  })

  test('rejects one byte past 512 KB', async () => {
    expect(await failure('x'.repeat(LIMIT + 1))).toBe('Source exceeds 512 KB limit')
  })

  test('rejects invalid JSON', async () => {
    expect(await failure('')).toBe('Invalid JSON')
    expect(await failure('{')).toBe('Invalid JSON')
  })

  test('rejects documents that are not architecture diagrams', async () => {
    const message = 'Only architecture diagrams are supported in this lab'
    expect(await failure('{"diagram_type":"sequence"}')).toBe(message)
    expect(await failure('{"diagram_type":"Architecture"}')).toBe(message)
    expect(await failure('[]')).toBe(message)
  })
})
