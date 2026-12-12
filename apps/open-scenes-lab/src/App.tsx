import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  backendLabel,
  isActiveBackend,
  parseRendererDataset,
  type RenderBackend,
} from './lib/capability.ts'
import {
  setViewerIpStream,
  setViewerOrbitLight,
  setViewerWeather,
} from './lib/iframe-bridge.ts'
import {
  defaultSceneId,
  LAB_SCENES,
  type LabSceneId,
} from './lib/scene-registry.ts'
import { clampWeather, weatherForPreset, type WeatherState } from './lib/weather-state.ts'
import { buildViewerPath, directorPatchUrl } from './lib/viewer-url.ts'

export function App() {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [sceneId, setSceneId] = useState<LabSceneId>(defaultSceneId())
  const [weather, setWeather] = useState<WeatherState>(weatherForPreset('clear'))
  const [mobileCam, setMobileCam] = useState(false)
  const [flythroughOn, setFlythroughOn] = useState(false)
  const [wallLight, setWallLight] = useState(0.65)
  const [backend, setBackend] = useState<RenderBackend>('unknown')
  const [fps, setFps] = useState('--')
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const activeScene = useMemo(
    () => LAB_SCENES.find((s) => s.id === sceneId) ?? LAB_SCENES[0],
    [sceneId],
  )

  const viewerSrc = useMemo(
    () =>
      buildViewerPath({
        sceneId,
        weather,
        mobileCam,
        flythrough: flythroughOn ? activeScene.flythroughParam : undefined,
      }),
    [sceneId, weather, mobileCam, flythroughOn, activeScene.flythroughParam],
  )

  useEffect(() => {
    setReady(false)
    setError(null)
    setBackend('unknown')
  }, [viewerSrc])

  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      const data = ev.data as { type?: string; fps?: string; ipStream?: boolean; renderer?: string }
      if (!data || typeof data !== 'object') return
      if (data.type === 'is:ready') {
        setReady(true)
        if (data.renderer) setBackend(parseRendererDataset(data.renderer))
      }
      if (data.type === 'is:telemetry') {
        if (data.fps) setFps(data.fps)
        if (data.renderer) setBackend(parseRendererDataset(data.renderer))
        if (typeof data.ipStream === 'boolean') setMobileCam(data.ipStream)
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const patchWallLight = useCallback(
    async (level: number) => {
      try {
        const res = await fetch(directorPatchUrl(sceneId), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: 'wall_hangar', level }),
        })
        if (!res.ok) throw new Error(`patch ${res.status}`)
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    },
    [sceneId],
  )

  const onWeatherChange = (next: WeatherState) => {
    const w = clampWeather(next)
    setWeather(w)
    setViewerWeather(iframeRef.current, w)
  }

  const onQualityToggle = (cam: boolean) => {
    setMobileCam(cam)
    setViewerIpStream(iframeRef.current, cam)
  }

  const onOrbitToggle = (on: boolean) => {
    setViewerOrbitLight(iframeRef.current, on)
  }

  return (
    <div className="lab-shell">
      <header className="lab-header">
        <strong>Open Scenes Lab</strong>
        <span className={`badge ${isActiveBackend(backend) ? 'ok' : ''}`}>
          {backendLabel(backend)}
        </span>
        <span className="muted">{ready ? fps : 'Loading viewer…'}</span>
      </header>

      <div className="lab-main">
        <aside className="lab-panel" aria-label="Lab controls">
          <ScenePicker sceneId={sceneId} onPick={setSceneId} />

          <div className="field">
            <label>Weather</label>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              {(['clear', 'drizzle', 'snowy'] as const).map((name) => (
                <button
                  key={name}
                  type="button"
                  className="btn"
                  onClick={() => onWeatherChange(weatherForPreset(name))}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>
              Snow {weather.snow.toFixed(2)}
            </label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={weather.snow}
              onChange={(e) => onWeatherChange({ ...weather, snow: Number(e.target.value) })}
            />
          </div>

          <div className="field">
            <label>
              Rain {weather.rain.toFixed(2)}
            </label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={weather.rain}
              onChange={(e) => onWeatherChange({ ...weather, rain: Number(e.target.value) })}
            />
          </div>

          <div className="field">
            <label>
              Fog {weather.fog.toFixed(2)}
            </label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={weather.fog}
              onChange={(e) => onWeatherChange({ ...weather, fog: Number(e.target.value) })}
            />
          </div>

          <div className="field">
            <label>Wall light (director patch)</label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={wallLight}
              onChange={(e) => {
                const v = Number(e.target.value)
                setWallLight(v)
                void patchWallLight(v)
              }}
            />
          </div>

          <div className="field">
            <label>Quality</label>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <button
                type="button"
                className={`btn ${mobileCam ? 'active' : ''}`}
                onClick={() => onQualityToggle(true)}
              >
                CAM / mobile
              </button>
              <button
                type="button"
                className={`btn ${!mobileCam ? 'active' : ''}`}
                onClick={() => onQualityToggle(false)}
              >
                HD
              </button>
            </div>
          </div>

          <div className="field">
            <label>{activeScene.flythroughLabel}</label>
            <button
              type="button"
              className={`btn ${flythroughOn ? 'active' : ''}`}
              onClick={() => setFlythroughOn((v) => !v)}
            >
              {flythroughOn ? 'Reload without fly-through' : 'Enable fly-through'}
            </button>
            <p className="muted">Toggles reload the upstream viewer with scene-specific guided routes.</p>
          </div>

          <div className="field">
            <label>Relight orbit</label>
            <button type="button" className="btn" onClick={() => onOrbitToggle(true)}>
              Orbit lights
            </button>
          </div>

          {error ? <p className="lab-error">{error}</p> : null}
        </aside>

        <div className="viewer-wrap">
          <iframe
            ref={iframeRef}
            title="Open Scenes viewer"
            src={viewerSrc}
            allow="autoplay"
          />
        </div>
      </div>
    </div>
  )
}

function ScenePicker({
  sceneId,
  onPick,
}: {
  sceneId: LabSceneId
  onPick: (id: LabSceneId) => void
}) {
  return (
    <div className="field">
      <label>Scene</label>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
        {LAB_SCENES.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`btn ${sceneId === s.id ? 'active' : ''}`}
            style={{ textAlign: 'left' }}
            onClick={() => onPick(s.id)}
          >
            <strong>
              {s.code} · {s.title}
            </strong>
            <div className="muted">{s.description}</div>
          </button>
        ))}
      </div>
    </div>
  )
}