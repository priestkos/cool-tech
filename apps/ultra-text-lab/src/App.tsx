import { useCallback, useEffect, useRef, useState } from 'react'
import { applyStressToParagraphRoot, syncSourceFromPreset } from './lib/dom-source.ts'
import { getPreset, type LabPresetId } from './lib/presets.ts'
import { approximateGlyphCount, stressParagraph } from './lib/stress-text.ts'
import { probeWebGpu, type WebGpuCapabilityState } from './lib/webgpu-capability.ts'
import { runUltraTextScene, type SceneTelemetry } from './scene/ultra-text-scene.ts'

const DEFAULT_PARAGRAPH =
  'Real browser layout drives a single WebGPU draw call. Zoom to see hybrid Slug + SDF size switching. Emoji stay vector: ✨ 🚀'

export function App() {
  const viewportRef = useRef<HTMLDivElement>(null)
  const sourceRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<{ dispose(): void } | null>(null)

  const [presetId, setPresetId] = useState<LabPresetId>('heading')
  const [paragraph, setParagraph] = useState(DEFAULT_PARAGRAPH)
  const [stress, setStress] = useState(1)
  const [fontSize, setFontSize] = useState(22)
  const [color, setColor] = useState('#f0f9ff')
  const [caps, setCaps] = useState<WebGpuCapabilityState>({ status: 'checking' })
  const [bootError, setBootError] = useState<string | null>(null)
  const [telemetry, setTelemetry] = useState<SceneTelemetry | null>(null)

  useEffect(() => {
    void probeWebGpu().then(setCaps)
  }, [])

  const rebuildSource = useCallback(() => {
    const source = sourceRef.current
    if (!source) return
    const preset = getPreset(presetId)
    const stressed =
      presetId === 'paragraph' ? stressParagraph(paragraph, stress) : paragraph
    syncSourceFromPreset(source, preset, stressed, fontSize, color)
    if (presetId !== 'paragraph' && stress > 1) {
      applyStressToParagraphRoot(source, stressed)
    }
  }, [color, fontSize, paragraph, presetId, stress])

  useEffect(() => {
    rebuildSource()
  }, [rebuildSource])

  const fontSizeRef = useRef(fontSize)
  fontSizeRef.current = fontSize

  const mountScene = useCallback(async () => {
    const host = viewportRef.current
    const source = sourceRef.current
    if (!host || !source) return
    if (caps.status === 'unavailable') {
      setBootError(caps.reason)
      return
    }
    if (caps.status !== 'available') return

    sceneRef.current?.dispose()
    sceneRef.current = null

    rebuildSource()
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))

    const handle = await runUltraTextScene({
      host,
      source,
      getFontSizeCssPx: () => fontSizeRef.current,
      onTelemetry: setTelemetry,
      onBootError: setBootError,
    })
    sceneRef.current = handle
    // eslint-disable-next-line react-hooks/exhaustive-deps -- scene mounts once; DOM edits use DomText observers
  }, [caps.status])

  useEffect(() => {
    if (caps.status !== 'available') return
    void mountScene()
    return () => {
      sceneRef.current?.dispose()
    }
  }, [caps.status, mountScene])

  const webgpuBadge =
    caps.status === 'checking'
      ? 'WebGPU: checking…'
      : caps.status === 'available'
        ? `WebGPU: ${caps.adapterName ?? 'ready'}`
        : 'WebGPU: unavailable'

  const glyphEstimate =
    presetId === 'paragraph'
      ? approximateGlyphCount(stressParagraph(paragraph, stress))
      : telemetry?.stats?.glyphs ?? '—'

  return (
    <div className="lab-root">
      <header className="lab-header">
        <strong>Ultra-Text Lab</strong>
        <span
          className={`badge ${caps.status === 'available' ? 'ok' : caps.status === 'unavailable' ? 'err' : 'warn'}`}
          data-testid="webgpu-badge"
        >
          {webgpuBadge}
        </span>
        {telemetry ? (
          <span className="badge ok" data-testid="render-path">
            {telemetry.renderHeadline}
          </span>
        ) : null}
        {telemetry ? (
          <span className="text-sm text-slate-400" data-testid="fps-readout">
            {telemetry.fps.toFixed(0)} fps · {telemetry.msPerFrame.toFixed(1)} ms/f
          </span>
        ) : null}
      </header>

      <div className="lab-main">
        <aside className="lab-sidebar">
          <div role="tablist" aria-label="Presets" className="flex flex-wrap gap-1">
            {(['heading', 'paragraph', 'ui-panel'] as const).map((id) => (
              <button
                key={id}
                type="button"
                className={`btn ${presetId === id ? 'active' : ''}`}
                data-testid={`preset-${id}`}
                onClick={() => setPresetId(id)}
              >
                {getPreset(id).label}
              </button>
            ))}
          </div>

          <label className="flex flex-col gap-1">
            Live text
            <textarea
              className="lab-editor"
              data-testid="text-editor"
              value={paragraph}
              onChange={(e) => setParagraph(e.target.value)}
            />
          </label>

          <label className="flex flex-col gap-1">
            Font size ({fontSize}px)
            <input
              type="range"
              min={14}
              max={48}
              value={fontSize}
              data-testid="font-size"
              onChange={(e) => setFontSize(Number(e.target.value))}
            />
          </label>

          <label className="flex flex-col gap-1">
            Color
            <input
              type="color"
              value={color}
              data-testid="text-color"
              onChange={(e) => setColor(e.target.value)}
            />
          </label>

          <label className="flex flex-col gap-1">
            Stress blocks ({stress}) · ~{glyphEstimate} glyphs
            <input
              type="range"
              min={1}
              max={24}
              value={stress}
              data-testid="stress-slider"
              onChange={(e) => setStress(Number(e.target.value))}
            />
          </label>

          <div className="stat-grid" data-testid="stats-panel">
            <div>
              <strong>Render detail</strong>
              <p className="m-0">{telemetry?.renderDetail ?? '…'}</p>
            </div>
            <div>
              <strong>Camera</strong>
              <p className="m-0">{telemetry ? `${telemetry.cameraDistance.toFixed(0)} u` : '…'}</p>
            </div>
            <div>
              <strong>Library stats</strong>
              <p className="m-0" data-testid="library-stats">
                {telemetry?.stats
                  ? `glyphs ${telemetry.stats.glyphs} · draws ${telemetry.stats.draws} · backend ${telemetry.stats.textBackend}`
                  : '…'}
              </p>
            </div>
          </div>
        </aside>

        <div className="lab-viewport" ref={viewportRef} data-testid="viewport">
          {bootError ? (
            <div className="lab-error" data-testid="boot-error">
              <div>
                <strong>WebGPU required</strong>
                <p>{bootError}</p>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div ref={sourceRef} className="measure-host" id="ultra-text-source" aria-hidden="true" />
    </div>
  )
}