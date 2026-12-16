import { define_document_schema, type Document } from '@svedit/react'

export const LAB_FIGURE_SRC = `${import.meta.env.BASE_URL ?? "/"}lab-figure.svg`

export const document_schema = define_document_schema({
  page: {
    kind: 'document',
    properties: {
      body: {
        type: 'node_array',
        node_types: ['heading', 'paragraph', 'figure', 'callout'],
        mark_types: [],
        default_node_type: 'paragraph',
      },
    },
  },
  heading: {
    kind: 'text',
    properties: {
      content: { type: 'text', mark_types: ['strong'], allow_newlines: false },
    },
  },
  paragraph: {
    kind: 'text',
    properties: {
      content: { type: 'text', mark_types: ['strong'], allow_newlines: true },
    },
  },
  figure: {
    kind: 'block',
    properties: {
      src: { type: 'string' },
      caption: { type: 'text', mark_types: ['strong'], allow_newlines: false },
    },
  },
  callout: {
    kind: 'block',
    properties: {
      tone: {
        type: 'string',
        values: ['info', 'success', 'warn'],
        default: 'info',
      },
      body: { type: 'text', mark_types: ['strong'], allow_newlines: true },
    },
  },
  strong: { kind: 'mark', properties: {} },
})

export type LabDocument = Document