import { useCallback, useEffect, useRef, useState } from 'react'
import { FLY_PRESETS, type FlyPresetId } from '@/lib/fly-presets.ts'
import { DEFAULT_ZONE_GEOJSON, validateGeoJsonText } from '@/lib/geojson-zone.ts'
import { DECLUTTER_DEMO_PINS, togglePinVisibility, type LabPinDraft } from '@/lib/pin-lab.ts'
import { probeWebGpu, type WebGpuCapabilityState } from '@/lib/webgpu-capability.ts'
import { useImmersiveMapLab } from '@/map/use-immersive-map.ts'
import type { ProjectionMode } from '@/map/map-settings.ts'

export function App() {
  const mapHostRef = useRef<HTMLDivElement>(null)
  const [caps, setCaps] = useState<WebGpuCapabilityState>({ status: 'checking' })
  const webgpuReady = caps.status === 'available'

  const { state, controls } = useImmersiveMapLab(mapHostRef, webgpuReady)

  const [projection, setProjection] = useState<ProjectionMode>('globe')
  const [terrainOn, setTerrainOn] = useState(true)
  const [buildingsOn, setBuildingsOn] = useState(true)
  const [geoText, setGeoText] = useState(DEFAULT_ZONE_GEOJSON)
  const [geoStatus, setGeoStatus] = useState('Edit GeoJSON and apply')
  const [pinDrafts, setPinDrafts] = useState<readonly LabPinDraft[]>(DECLUTTER_DEMO_PINS)
  const [selectedPinId, setSelectedPinId] = useState<number | null>(null)

  useEffect(() => {
    void probeWebGpu().then(setCaps)
  }, [])

  useEffect(() => {
    if (!controls) return
    controls.syncPins(pinDrafts)
  }, [controls, pinDrafts])

  const handleProjection = useCallback(
    async (mode: ProjectionMode) => {
      setProjection(mode)
      await controls?.setProjection(mode)
    },
    [controls],
  )

  const handleTerrain = useCallback(
    async (on: boolean) => {
      setTerrainOn(on)
      await controls?.setTerrainEnabled(on)
    },
    [controls],
  )

  const handleBuildings = useCallback(
    async (on: boolean) => {
      setBuildingsOn(on)
      await controls?.setBuildingsEnabled(on)
    },
    [controls],
  )

  const applyGeoJson = useCallback(() => {
    if (!controls) {
      setGeoStatus(validateGeoJsonText(geoText).message)
      return
    }
    const result = controls.applyGeoJson(geoText)
    setGeoStatus(result.message)
  }, [controls, geoText])

  const fly = useCallback(
    (id: FlyPresetId) => {
      controls?.flyToPreset(id)
    },
    [controls],
  )

  const bootError = state.bootError ?? (caps.status === 'unavailable' ? caps.reason : null)

  return (
    <div className="lab-root">
      <header className="lab-header">
        <div>
          <h1 className="lab-title">ImmersiveMap Web Lab</h1>
          <p className="lab-subtitle">
            Real <code>@artembobkin/immersive-map@0.7.0</code> — WebGPU globe, tiles, terrain, buildings
          </p>
        </div>
        <div
          className="badge"
          data-testid="webgpu-badge"
          data-status={caps.status}
        >
          {caps.status === 'checking' && 'WebGPU: checking…'}
          {caps.status === 'available' && `WebGPU: ${caps.adapterName ?? 'ready'}`}
          {caps.status === 'unavailable' && `WebGPU unavailable`}
        </div>
        <div className="badge" data-testid="engine-version">
          engine {state.engineVersion}
        </div>
        <div className="badge" data-testid="tiles-status">
          {state.tilesReady ? 'tiles ready' : state.mapReady ? 'loading tiles…' : 'booting…'}
        </div>
      </header>

      <main className="lab-main">
        <aside className="lab-sidebar" data-testid="controls-panel">
          <section>
            <h2>Projection</h2>
            <div className="btn-row">
              <button
                type="button"
                data-testid="projection-globe"
                className={projection === 'globe' ? 'active' : ''}
                onClick={() => void handleProjection('globe')}
                disabled={!webgpuReady}
              >
                Globe
              </button>
              <button
                type="button"
                data-testid="projection-flat"
                className={projection === 'flat' ? 'active' : ''}
                onClick={() => void handleProjection('flat')}
                disabled={!webgpuReady}
              >
                Flat map
              </button>
            </div>
            <p className="hint">Globe uses the engine morph; flat disables the sphere entirely.</p>
          </section>

          <section>
            <h2>Fly to</h2>
            <div className="btn-grid">
              {FLY_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  data-testid={`fly-${p.id}`}
                  onClick={() => fly(p.id)}
                  disabled={!controls}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </section>

          <section>
            <h2>Terrain & buildings</h2>
            <label className="switch-row">
              <input
                type="checkbox"
                data-testid="toggle-terrain"
                checked={terrainOn}
                onChange={(e) => void handleTerrain(e.target.checked)}
                disabled={!controls}
              />
              Terrain relief / hillshade
            </label>
            <label className="switch-row">
              <input
                type="checkbox"
                data-testid="toggle-buildings"
                checked={buildingsOn}
                onChange={(e) => void handleBuildings(e.target.checked)}
                disabled={!controls}
              />
              Extruded 3D buildings
            </label>
          </section>

          <section>
            <h2>GeoJSON zone</h2>
            <textarea
              data-testid="geojson-editor"
              value={geoText}
              onChange={(e) => setGeoText(e.target.value)}
              rows={8}
              spellCheck={false}
            />
            <button type="button" data-testid="geojson-apply" onClick={applyGeoJson} disabled={!controls}>
              Apply overlay
            </button>
            <p className="hint" data-testid="geojson-status">
              {geoStatus}
            </p>
          </section>

          <section>
            <h2>Pins (declutter)</h2>
            <ul className="pin-list">
              {pinDrafts.map((pin) => (
                <li key={pin.id}>
                  <button
                    type="button"
                    data-testid={`pin-toggle-${pin.id}`}
                    className={pin.visible ? 'active' : ''}
                    onClick={() => setPinDrafts((d) => togglePinVisibility(d, pin.id))}
                  >
                    {pin.label}
                  </button>
                  <button
                    type="button"
                    data-testid={`pin-select-${pin.id}`}
                    onClick={() => setSelectedPinId(pin.id)}
                  >
                    Inspect
                  </button>
                </li>
              ))}
            </ul>
            <p className="hint" data-testid="pin-selection">
              {selectedPinId
                ? `Selected pin #${selectedPinId} — zoom to Rome and watch pins push apart.`
                : 'Tap Inspect, then fly to Rome.'}
            </p>
          </section>
        </aside>

        <div className="lab-viewport-wrap">
          <div className="readout" data-testid="camera-readout">
            {state.viewReadout}
          </div>
          {bootError ? (
            <div className="boot-error" data-testid="boot-error" role="alert">
              <strong>Map cannot start</strong>
              <p>{bootError}</p>
              <p>
                Use a WebGPU browser (Chrome / Edge / Safari 18+). For headless capture this repo uses software
                WebGPU (Lavapipe) with <code>--enable-unsafe-webgpu</code>, not SwiftShader.
              </p>
            </div>
          ) : null}
          <div
            ref={mapHostRef}
            className="lab-map-host"
            data-testid="viewport"
            aria-label="ImmersiveMap canvas host"
          />
        </div>
      </main>
    </div>
  )
}