import { describe, expect, test } from 'bun:test'
import { Session } from '@svedit/react'
import { createLabConfig } from './lab-config.ts'
import { getPresetDocument } from './presets.ts'
import { document_schema } from './schema.ts'

describe('session history', () => {
  test('undo and redo restore document text after insert', () => {
    const doc = getPresetDocument('intro')
    const session = new Session(document_schema, doc, createLabConfig())
    const before = session.doc.nodes.paragraph_intro.content.content

    session.selection = {
      type: 'text',
      path: ['paragraph_intro', 'content'],
      anchor_offset: before.length,
      focus_offset: before.length,
    }
    session.apply(session.tr.insert_text('!'))
    expect(session.doc.nodes.paragraph_intro.content.content).toBe(`${before}!`)
    expect(session.can_undo).toBe(true)

    session.undo()
    expect(session.doc.nodes.paragraph_intro.content.content).toBe(before)
    expect(session.can_redo).toBe(true)

    session.redo()
    expect(session.doc.nodes.paragraph_intro.content.content).toBe(`${before}!`)
  })

  test('registers undo and redo commands when Svedit initializes the session', () => {
    const session = new Session(document_schema, getPresetDocument('intro'), createLabConfig())
    session.initialize_commands({
      session,
      editable: true,
      is_composing: false,
      canvas_el: undefined,
      canvas_focused: false,
      focus_canvas: () => {},
    })
    expect(session.commands.undo).toBeDefined()
    expect(session.commands.redo).toBeDefined()
  })
})