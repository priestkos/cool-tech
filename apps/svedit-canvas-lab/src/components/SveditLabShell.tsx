import {
  KeyMapper,
  KeyMapperContext,
  Session,
  Svedit,
  useSnapshot,
} from '@svedit/react'
import '@svedit/react/svedit.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Document } from '@svedit/react'
import { Redo2, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button.tsx'
import { Textarea } from '@/components/ui/textarea.tsx'
import { createLabConfig } from '@/lib/lab-config.ts'
import { parseDocumentJson, serializeDocument } from '@/lib/document-json.ts'
import { document_schema } from '@/lib/schema.ts'

type SveditLabShellProps = {
  initialDocument: Document
}

function HistoryToolbar({ session }: { session: Session<typeof document_schema> }) {
  const can_undo = useSnapshot([session], () => session.can_undo)
  const can_redo = useSnapshot([session], () => session.can_redo)

  return (
    <div className="flex flex-wrap items-center gap-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        data-testid="undo-btn"
        disabled={!can_undo}
        onClick={() => void session.commands.undo?.execute()}
      >
        <Undo2 className="size-3.5" />
        Undo
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        data-testid="redo-btn"
        disabled={!can_redo}
        onClick={() => void session.commands.redo?.execute()}
      >
        <Redo2 className="size-3.5" />
        Redo
      </Button>
      <span className="text-muted-foreground ml-1 text-xs">Ctrl+Z / Ctrl+Shift+Z · Ctrl+B strong</span>
    </div>
  )
}

function DocumentJsonPane({
  session,
  onReplaceDocument,
}: {
  session: Session<typeof document_schema>
  onReplaceDocument: (document: Document) => void
}) {
  const liveJson = useSnapshot([session], () => serializeDocument(session.doc))
  const [draft, setDraft] = useState(liveJson)
  const [error, setError] = useState<string | null>(null)
  const editingRef = useRef(false)

  useEffect(() => {
    if (!editingRef.current) {
      setDraft(liveJson)
      setError(null)
    }
  }, [liveJson])

  function tryApply(text: string) {
    const result = parseDocumentJson(text, document_schema)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setError(null)
    onReplaceDocument(result.document)
    editingRef.current = false
    setDraft(serializeDocument(result.document))
  }

  return (
    <div className="flex min-h-0 flex-col gap-2" data-testid="json-pane">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-medium text-sm">Document JSON</h2>
        <span className="text-muted-foreground text-xs">Updates live · blur to apply edits</span>
      </div>
      <Textarea
        data-testid="json-textarea"
        className="min-h-[min(70vh,520px)] flex-1 resize-y"
        spellCheck={false}
        value={draft}
        onFocus={() => {
          editingRef.current = true
        }}
        onChange={(event) => {
          editingRef.current = true
          setDraft(event.target.value)
          setError(null)
        }}
        onBlur={() => {
          tryApply(draft)
        }}
      />
      {error ? (
        <p className="text-destructive text-xs" data-testid="json-error" role="alert">
          {error}
        </p>
      ) : (
        <p className="text-muted-foreground text-xs">Invalid JSON is rejected with a message — the canvas stays unchanged.</p>
      )}
    </div>
  )
}

export function SveditLabShell({ initialDocument }: SveditLabShellProps) {
  const config = useMemo(() => createLabConfig(), [])
  const [session] = useState(() => new Session(document_schema, initialDocument, config))
  const [key_mapper] = useState(() => new KeyMapper())
  const [editable, setEditable] = useState(true)

  useEffect(() => {
    const handle_keydown = (event: KeyboardEvent) => key_mapper.handle_keydown(event)
    window.addEventListener('keydown', handle_keydown)
    return () => window.removeEventListener('keydown', handle_keydown)
  }, [key_mapper])

  const replaceDocument = (document: Document) => {
    session.doc = structuredClone(document)
    session.selection = null
  }

  return (
    <KeyMapperContext.Provider value={key_mapper}>
      <div className="lab-columns">
        <section className="lab-canvas-panel" data-testid="canvas-panel">
          <HistoryToolbar session={session} />
          <Svedit
            session={session}
            path={[session.doc.document_id]}
            className="lab-canvas"
            editable={editable}
            on_editable_change={setEditable}
            spellcheck="false"
          />
        </section>
        <section className="lab-json-panel">
          <DocumentJsonPane session={session} onReplaceDocument={replaceDocument} />
        </section>
      </div>
    </KeyMapperContext.Provider>
  )
}