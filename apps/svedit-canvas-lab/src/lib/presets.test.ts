import { describe, expect, test } from 'bun:test'
import { validate_document } from '@svedit/react'
import { listPresets } from './presets.ts'
import { document_schema } from './schema.ts'

describe('presets', () => {
  test('each preset validates against the lab schema', () => {
    for (const preset of listPresets()) {
      expect(() => validate_document(preset.document, document_schema)).not.toThrow()
      expect(preset.document.document_id).toBeTruthy()
    }
  })
})