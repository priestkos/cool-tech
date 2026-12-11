import { useCallback, useEffect, useRef, useState } from 'react'
import { probeCapabilities } from '@nedo/index.ts'
import { ColliderToggleState } from './lib/collider-state.ts'
import { resolveRuntimePath, type CapabilitySnapshot } from './lib/probe-path.ts'
import { runAtelierScene } from './scenes/atelier/main.ts'
import { runGeleeScene } from './scenes/gelee/main.ts'
import { ATELIER_HUD, GELEE_HUD } from './scenes/hud-templates.ts'
import type { FrameTelemetry, PrecisionChoice, SceneHandle } from './scenes/scene-types.ts'

type LabScene = 'atelier' | 'gelee'

export function App() {
  const canvasRef = useRef<HTMLDivElement>(null)
  const hudRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<SceneHandle | null>(null)

  const [scene, setScene] = useState<LabScene>('atelier')
  const [precisionChoice, setPrecisionChoice] = useState<PrecisionChoice>('auto')
  const [caps, setCaps] = useState<CapabilitySnapshot | null>(null)
  const [pathNote, setPathNote] = useState<string | undefined>()
  const [activeBackend, setActiveBackend] = useState<string>('…')
  const [activePrecision, setActivePrecision] = useState<string>('…')
  const [telemetry, setTelemetry] = useState<FrameTelemetry>({ fps: 0, msPerFrame: 0 })
  const [colliderLabels, setColliderLabels] = useState<{ label: string; enabled: boolean }[]>([])
  const [bootError, setBootError] = useState<string | null>(null)
  const colliderState = useRef(new ColliderToggleState())

  useEffect(() => {
    void probeCapabilities().then(setCaps)
  }, [])

  const mountScene = useCallback(async () => {
    const canvasHost = canvasRef.current
    const hudRoot = hudRef.current
    if (!canvasHost || !hudRoot || !caps) return

    sceneRef.current?.dispose()
    sceneRef.current = null
    setBootError(null)
    setColliderLabels([])

    hudRoot.className = `scene-hud-layer ${scene === 'atelier' ? 'atelier-theme' : 'gelee-theme'}`
    hudRoot.innerHTML = scene === 'atelier' ? ATELIER_HUD : GELEE_HUD
    canvasHost.replaceChildren()

    const path = resolveRuntimePath(caps, precisionChoice, true)
    setPathNote(path.note)
    if (!caps.webgpu && path.backend === 'webgpu') {
      setBootError(path.note ?? 'WebGPU required for these demo scenes.')
      setActiveBackend('none')
      return
    }

    const runner = scene === 'atelier' ? runAtelierScene : runGeleeScene
    try {
      const handle = await runner({
        hudRoot,
        canvasHost,
        precision: path.precision,
        backend: path.backend,
        onFrame: setTelemetry,
        onCollidersReady: (entries) => {
          colliderState.current.setEntries(entries)
          setColliderLabels(entries.map((e) => ({ label: e.label, enabled: e.enabled })))
        },
        onWorldInfo: (info) => {
          setActiveBackend(info.backend)
          setActivePrecision(info.precision)
        },
      })
      sceneRef.current = handle
      if (!handle.ok) {
        setBootError(handle.error ?? 'Scene failed to start.')
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setBootError(msg)
    }
  }, [caps, precisionChoice, scene])

  useEffect(() => {
    void mountScene()
    return () => {
      sceneRef.current?.dispose()
    }
  }, [mountScene])

  useEffect(() => {
    const ro = new ResizeObserver(() => {
      window.dispatchEvent(new Event('resize'))
    })
    if (canvasRef.current) ro.observe(canvasRef.current)
    return () => ro.disconnect()
  }, [])

  const onColliderToggle = (label: string, enabled: boolean) => {
    colliderState.current.toggle(label, enabled)
    setColliderLabels((prev) => prev.map((c) => (c.label === label ? { ...c, enabled } : c)))
  }

  const f16Disabled = caps ? !caps.shaderF16 : false

  return (
    <div className="lab-root">
      <header className="lab-header">
        <strong>NeDO Sim Lab</strong>
        <div className="flex gap-1" role="tablist" aria-label="Scenes">
          {(['atelier', 'gelee'] as const).map((id) => (
            <button
              key={id}
              type="button"
              className={`btn ${scene === id ? 'active' : ''}`}
              onClick={() => setScene(id)}
            >
              {id === 'atelier' ? 'Atelier' : 'Gelée'}
            </button>
          ))}
        </div>
        <label className="text-sm flex items-center gap-1">
          Precision
          <select
            className="btn"
            value={precisionChoice}
            onChange={(e) => setPrecisionChoice(e.target.value as PrecisionChoice)}
          >
            <option value="auto">auto</option>
            <option value="fp32">fp32</option>
            <option value="f16" disabled={f16Disabled}>
              f16{f16Disabled ? ' (unavailable)' : ''}
            </option>
          </select>
        </label>
        <span className="badge ok" title="Running world precision">
          running {activePrecision} · {activeBackend}
        </span>
        {caps && (
          <>
            <span className={`badge ${caps.webgpu ? 'ok' : 'bad'}`}>WebGPU {caps.webgpu ? 'yes' : 'no'}</span>
            <span className={`badge ${caps.shaderF16 ? 'ok' : 'warn'}`}>
              shader-f16 {caps.shaderF16 ? 'yes' : 'no'}
            </span>
          </>
        )}
        <span className="badge">
          {telemetry.fps > 0 ? `${telemetry.fps.toFixed(0)} fps · ${telemetry.msPerFrame.toFixed(1)} ms` : '— fps'}
        </span>
      </header>
      <div className="lab-main">
        <aside className="lab-sidebar">
          <p className="text-xs text-neutral-400 mb-2">Colliders (upstream labels)</p>
          <div className="collider-list">
            {colliderLabels.map((c) => (
              <label key={c.label}>
                <input
                  type="checkbox"
                  checked={c.enabled}
                  onChange={(e) => onColliderToggle(c.label, e.target.checked)}
                />
                {c.label}
              </label>
            ))}
            {colliderLabels.length === 0 && <span className="text-neutral-500">No colliders yet</span>}
          </div>
          {pathNote && <p className="text-xs text-amber-200/90 mt-3">{pathNote}</p>}
          {bootError && <p className="lab-error text-sm">{bootError}</p>}
        </aside>
        <section className="lab-viewport" aria-label="Simulation viewport">
          <div ref={canvasRef} className="scene-canvas-host" />
          <div ref={hudRef} className="scene-hud-layer atelier-theme" />
        </section>
      </div>
    </div>
  )
}