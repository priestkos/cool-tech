import {
  fill_document_defaults,
  validate_document,
  type Document,
  type DocumentSchema,
} from '@svedit/react'

export type DocumentJsonResult =
  | { ok: true; document: Document }
  | { ok: false; message: string }

function formatValidationError(error: unknown): string {
  if (error instanceof Error) return error.message
  return 'Document failed validation.'
}

export function parseDocumentJson(text: string, schema: DocumentSchema): DocumentJsonResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, message: 'Invalid JSON syntax. Fix brackets, quotes, or trailing commas.' }
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, message: 'Root value must be a JSON object (the Svedit document).' }
  }

  try {
    const filled = fill_document_defaults(parsed as Document, schema)
    validate_document(filled, schema)
    return { ok: true, document: filled }
  } catch (error) {
    return { ok: false, message: formatValidationError(error) }
  }
}

export function serializeDocument(document: Document): string {
  return `${JSON.stringify(document, null, 2)}\n`
}