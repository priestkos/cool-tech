import type { Document } from '@svedit/react'
import { LAB_FIGURE_SRC } from './schema.ts'

export type LabPresetId = 'intro' | 'showcase'

export type LabPreset = {
  id: LabPresetId
  label: string
  description: string
  document: Document
}

const emptyText = { content: '', marks: [], annotations: [] }

export const PRESETS: Record<LabPresetId, LabPreset> = {
  intro: {
    id: 'intro',
    label: 'Intro',
    description: 'Welcome copy with a callout block.',
    document: {
      document_id: 'page_intro',
      nodes: {
        page_intro: {
          id: 'page_intro',
          type: 'page',
          body: { nodes: ['heading_intro', 'paragraph_intro', 'callout_intro'], marks: [], annotations: [] },
        },
        heading_intro: {
          id: 'heading_intro',
          type: 'heading',
          content: { content: 'Svedit on the canvas', marks: [], annotations: [] },
        },
        paragraph_intro: {
          id: 'paragraph_intro',
          type: 'paragraph',
          content: {
            content:
              'Edit directly in the layout: click text, press Enter for new blocks, and use Ctrl+B for strong. The JSON pane mirrors every change.',
            marks: [],
            annotations: [],
          },
        },
        callout_intro: {
          id: 'callout_intro',
          type: 'callout',
          tone: 'info',
          body: {
            content: 'Try switching to the Showcase preset or paste valid JSON on the right.',
            marks: [],
            annotations: [],
          },
        },
      },
    },
  },
  showcase: {
    id: 'showcase',
    label: 'Showcase',
    description: 'Figure block plus mixed paragraphs.',
    document: {
      document_id: 'page_show',
      nodes: {
        page_show: {
          id: 'page_show',
          type: 'page',
          body: {
            nodes: ['heading_show', 'figure_show', 'paragraph_show', 'callout_show'],
            marks: [],
            annotations: [],
          },
        },
        heading_show: {
          id: 'heading_show',
          type: 'heading',
          content: { content: 'Blocks rendered by this lab', marks: [], annotations: [] },
        },
        figure_show: {
          id: 'figure_show',
          type: 'figure',
          src: LAB_FIGURE_SRC,
          caption: { content: 'Bundled SVG — no CDN requests.', marks: [], annotations: [] },
        },
        paragraph_show: {
          id: 'paragraph_show',
          type: 'paragraph',
          content: {
            content: 'Custom components own heading, paragraph, figure, and callout nodes. Selection and history come from @svedit/core.',
            marks: [],
            annotations: [],
          },
        },
        callout_show: {
          id: 'callout_show',
          type: 'callout',
          tone: 'success',
          body: {
            content: 'Undo with Ctrl+Z or the toolbar after you edit this line.',
            marks: [],
            annotations: [],
          },
        },
      },
    },
  },
}

export function listPresets(): LabPreset[] {
  return Object.values(PRESETS)
}

export function getPresetDocument(id: LabPresetId): Document {
  return structuredClone(PRESETS[id].document)
}

export function createEmptyParagraphNode(id: string) {
  return {
    id,
    type: 'paragraph' as const,
    content: { ...emptyText },
  }
}