import {
  BreakTextNodeCommand,
  InsertDefaultNodeCommand,
  RedoCommand,
  ToggleMarkCommand,
  UndoCommand,
  define_keymap,
  type EditorContext,
  type SessionConfig,
  type Transaction,
} from '@svedit/react'
import { CalloutNode } from '../components/nodes/CalloutNode.tsx'
import { FigureNode } from '../components/nodes/FigureNode.tsx'
import { HeadingNode } from '../components/nodes/HeadingNode.tsx'
import { PageNode } from '../components/nodes/PageNode.tsx'
import { ParagraphNode } from '../components/nodes/ParagraphNode.tsx'
import { StrongMark } from '../components/nodes/StrongMark.tsx'
import { LAB_FIGURE_SRC } from './schema.ts'

export function createLabConfig(): SessionConfig {
  return {
    node_components: {
      page: PageNode,
      heading: HeadingNode,
      paragraph: ParagraphNode,
      figure: FigureNode,
      callout: CalloutNode,
      strong: StrongMark,
    },
    inserters: {
      paragraph: (tr: Transaction, content = { content: '', marks: [], annotations: [] }) => {
        const id = tr.generate_id()
        tr.create({ id, type: 'paragraph', content })
        tr.insert_nodes([id])
      },
      heading: (tr: Transaction, content = { content: '', marks: [], annotations: [] }) => {
        const id = tr.generate_id()
        tr.create({ id, type: 'heading', content })
        tr.insert_nodes([id])
      },
      figure: (tr: Transaction) => {
        const id = tr.generate_id()
        tr.create({
          id,
          type: 'figure',
          src: LAB_FIGURE_SRC,
          caption: { content: '', marks: [], annotations: [] },
        })
        tr.insert_nodes([id])
      },
      callout: (tr: Transaction) => {
        const id = tr.generate_id()
        tr.create({
          id,
          type: 'callout',
          tone: 'info',
          body: { content: '', marks: [], annotations: [] },
        })
        tr.insert_nodes([id])
      },
    },
    create_commands_and_keymap: (context: EditorContext) => {
      const commands = {
        undo: new UndoCommand(context),
        redo: new RedoCommand(context),
        toggle_strong: new ToggleMarkCommand('strong', context),
        break_text_node: new BreakTextNodeCommand(context),
        insert_default_node: new InsertDefaultNodeCommand(context),
      }
      const keymap = define_keymap({
        'meta+z,ctrl+z': [commands.undo],
        'meta+shift+z,ctrl+shift+z': [commands.redo],
        'meta+b,ctrl+b': [commands.toggle_strong],
        enter: [commands.break_text_node, commands.insert_default_node],
      })
      return { commands, keymap }
    },
  }
}