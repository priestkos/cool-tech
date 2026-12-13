import { describe, expect, test } from 'bun:test'
import { getPresetDocument } from './presets.ts'
import { parseDocumentJson, serializeDocument } from './document-json.ts'
import { document_schema } from './schema.ts'

describe('document-json', () => {
  test('round-trips a valid preset document', () => {
    const doc = getPresetDocument('intro')
    const text = serializeDocument(doc)
    const result = parseDocumentJson(text, document_schema)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.document.document_id).toBe(doc.document_id)
    }
  })

  test('rejects invalid JSON syntax', () => {
    const result = parseDocumentJson('{no', document_schema)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.message).toContain('Invalid JSON')
  })

  test('rejects schema-invalid documents', () => {
    const result = parseDocumentJson(
      '{"document_id":"x","nodes":{"x":{"id":"x","type":"not_a_real_type","body":{"nodes":[],"marks":[],"annotations":[]}}}}',
      document_schema,
    )
    expect(result.ok).toBe(false)
  })
})