import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { summarizeDeltaRows, type DeltaRow } from './lib/delta.ts'
import { parseFixtureCatalog, type FixtureSummary } from './lib/fixtures.ts'
import { repairReceiptFromArchify, type RepairReceiptView } from './lib/repair-receipt.ts'
import {
  buildTraceGraph,
  parseArchitectureSource,
  traverseDownstream,
  type TraceGraph,
} from './lib/trace.ts'

type ValidateRenderResponse =
  | { ok: true; html: string; receipt: unknown }
  | { ok: false; receipt: unknown; error: string }

export function App() {
  const [fixtures, setFixtures] = useState<FixtureSummary[]>([])
  const [fixtureId, setFixtureId] = useState<string>('')
  const [editorText, setEditorText] = useState('')
  const [lastGoodHtml, setLastGoodHtml] = useState<string | null>(null)
  const [validating, setValidating] = useState(false)
  const [receiptView, setReceiptView] = useState<RepairReceiptView | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [deltaRows, setDeltaRows] = useState<DeltaRow[]>([])
  const [deltaSummary, setDeltaSummary] = useState<ReturnType<typeof summarizeDeltaRows> | null>(null)
  const [deltaOpen, setDeltaOpen] = useState(false)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const { gallery, deltaBase, deltaHead } = useMemo(() => parseFixtureCatalog(fixtures), [fixtures])

  const traceGraph: TraceGraph | null = useMemo(() => {
    try {
      const { components, connections } = parseArchitectureSource(editorText)
      if (!components.length) return null
      return buildTraceGraph(components, connections)
    } catch {
      return null
    }
  }, [editorText])

  const downstream = useMemo(() => {
    if (!traceGraph || !selectedId) return []
    return traverseDownstream(traceGraph, selectedId)
  }, [selectedId, traceGraph])

  const upstream = useMemo(() => {
    if (!traceGraph || !selectedId) return []
    return traceGraph.upstream.get(selectedId) ?? []
  }, [selectedId, traceGraph])

  const wireDiagramClicks = useCallback(() => {
    const frame = iframeRef.current
    if (!frame) return
    const doc = frame.contentDocument
    if (!doc) return
    const nodes = doc.querySelectorAll('[data-node-id]')
    for (const node of nodes) {
      const id = node.getAttribute('data-node-id')
      if (!id) continue
      node.addEventListener('click', (event) => {
        event.preventDefault()
        setSelectedId(id)
      })
    }
  }, [])

  const runValidate = useCallback(
    async (source: string) => {
      setValidating(true)
      try {
        const res = await fetch('/api/validate-render', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source }),
        })
        const data = (await res.json()) as ValidateRenderResponse
        const view = repairReceiptFromArchify(data.receipt)
        setReceiptView(view)
        if (data.ok && 'html' in data && data.html) {
          setLastGoodHtml(data.html)
        }
      } catch {
        setReceiptView({
          ok: false,
          headline: 'Request failed',
          diagnostics: [],
        })
      } finally {
        setValidating(false)
      }
    },
    [],
  )

  const loadFixture = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/fixtures/${encodeURIComponent(id)}`)
      if (!res.ok) return
      const data = (await res.json()) as { source: string }
      setFixtureId(id)
      resetDebounceSkip()
      setEditorText(data.source)
      setSelectedId(null)
      await runValidate(data.source)
    },
    [runValidate],
  )

  useEffect(() => {
    void (async () => {
      const res = await fetch('/api/fixtures')
      const data = (await res.json()) as { fixtures: FixtureSummary[] }
      setFixtures(data.fixtures)
      const preferred =
        data.fixtures.find((f) => f.id === 'mco-runtime.architecture.json') ?? data.fixtures[0]
      if (preferred) await loadFixture(preferred.id)
    })()
  }, [loadFixture])

  const skipDebounceRef = useRef(true)
  const resetDebounceSkip = () => {
    skipDebounceRef.current = true
  }
  useEffect(() => {
    if (!editorText) return
    if (skipDebounceRef.current) {
      skipDebounceRef.current = false
      return
    }
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      void runValidate(editorText)
    }, 900)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [editorText, runValidate])

  useEffect(() => {
    wireDiagramClicks()
  }, [lastGoodHtml, wireDiagramClicks])

  const runDelta = async () => {
    if (!deltaBase || !deltaHead) return
    const [baseRes, headRes] = await Promise.all([
      fetch(`/api/fixtures/${encodeURIComponent(deltaBase.id)}`),
      fetch(`/api/fixtures/${encodeURIComponent(deltaHead.id)}`),
    ])
    const base = await baseRes.json()
    const head = await headRes.json()
    const res = await fetch('/api/architecture-delta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ base: base.source, head: head.source }),
    })
    const data = (await res.json()) as { ok?: boolean; rows?: DeltaRow[] }
    if (data.ok && data.rows) {
      setDeltaRows(data.rows)
      setDeltaSummary(summarizeDeltaRows(data.rows))
      setDeltaOpen(true)
    }
  }

  const validationBadge = validating
    ? 'Validating…'
    : receiptView?.ok
      ? 'Pass'
      : receiptView
        ? 'Repair receipt'
        : 'Idle'

  return (
    <div className="lab-root">
      <header className="lab-header">
        <strong>Archify Map Lab</strong>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <select
            className="fixture-select"
            data-testid="fixture-select"
            value={fixtureId}
            onChange={(e) => void loadFixture(e.target.value)}
          >
            {gallery.map((f) => (
              <option key={f.id} value={f.id}>
                {f.title}
              </option>
            ))}
          </select>
          <span
            className={`badge ${validating ? 'idle' : receiptView?.ok ? 'ok' : receiptView ? 'err' : 'idle'}`}
            data-testid="validation-badge"
          >
            {validationBadge}
          </span>
          <button type="button" className="ghost" data-testid="delta-button" onClick={() => void runDelta()}>
            Architecture Delta
          </button>
        </div>
      </header>

      <div className="lab-grid">
        <section className="panel" style={{ gridRow: 'span 2' }}>
          <div className="panel-head">JSON source</div>
          <div className="panel-body">
            <textarea
              className="json-editor"
              data-testid="json-editor"
              value={editorText}
              spellCheck={false}
              onChange={(e) => setEditorText(e.target.value)}
            />
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">Rendered diagram (last good)</div>
          <div className="panel-body" style={{ padding: 0 }}>
            {lastGoodHtml ? (
              <iframe
                ref={iframeRef}
                className="diagram-frame"
                data-testid="diagram-frame"
                title="Archify diagram"
                sandbox="allow-scripts allow-same-origin"
                srcDoc={lastGoodHtml}
                onLoad={wireDiagramClicks}
              />
            ) : (
              <p style={{ padding: '1rem', color: 'var(--muted)' }}>Run validation to render.</p>
            )}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">Validation / trace</div>
          <div className="panel-body">
            {receiptView && !receiptView.ok && (
              <ul className="receipt-list" data-testid="repair-receipt">
                <li>
                  <strong>{receiptView.headline}</strong>
                  {receiptView.stage ? ` (${receiptView.stage})` : ''}
                </li>
                {receiptView.diagnostics.map((d, i) => (
                  <li key={`${d.code ?? 'diag'}-${i}`}>
                    <code>{d.code}</code> — {d.message}
                  </li>
                ))}
              </ul>
            )}
            {receiptView?.ok && <p data-testid="validation-ok">Archify validate passed.</p>}

            <p style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
              Click a component in the diagram (or list) to inspect reachability.
            </p>
            <div className="trace-list" data-testid="component-trace">
              {traceGraph &&
                [...traceGraph.labels.keys()].sort().map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={`trace-chip ${selectedId === id ? 'active' : ''}`}
                    onClick={() => setSelectedId(id)}
                  >
                    {traceGraph.labels.get(id)}
                  </button>
                ))}
            </div>
            {selectedId && (
              <div style={{ marginTop: '0.75rem', fontSize: '0.8rem' }}>
                <p>
                  <strong>{selectedId}</strong> downstream: {downstream.join(' → ') || '—'}
                </p>
                <p>Upstream callers: {upstream.join(', ') || '—'}</p>
              </div>
            )}

            {deltaOpen && deltaSummary && (
              <div style={{ marginTop: '1rem' }} data-testid="delta-panel">
                <p>
                  Delta — added {deltaSummary.added}, removed {deltaSummary.removed}, changed{' '}
                  {deltaSummary.changed}
                </p>
                <table className="delta-table">
                  <thead>
                    <tr>
                      <th>Status</th>
                      <th>Kind</th>
                      <th>Id</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deltaRows.slice(0, 40).map((row) => (
                      <tr key={row.key ?? `${row.kindKey}:${row.id}`}>
                        <td>{row.status}</td>
                        <td>{row.kind}</td>
                        <td>{row.id}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}