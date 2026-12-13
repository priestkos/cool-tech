import {
  ImmersiveMap,
  ImmersiveMapLayer,
  ImmersiveMapPolygonStyle,
  immersiveMapVersion,
} from '@artembobkin/immersive-map'
import type { MapView } from '@artembobkin/immersive-map'
import { useCallback, useEffect, useRef, useState } from 'react'
import { getFlyPreset, type FlyPresetId } from '@/lib/fly-presets.ts'
import { geoJsonSourceIdentity, validateGeoJsonText } from '@/lib/geojson-zone.ts'
import { visibleEnginePins, type LabPinDraft } from '@/lib/pin-lab.ts'
import { buildMapSettings, type ProjectionMode } from '@/map/map-settings.ts'

export interface MapLabState {
  readonly mapReady: boolean
  readonly tilesReady: boolean
  readonly engineVersion: string
  readonly viewReadout: string
  readonly transition: number
  readonly bootError: string | null
}

export interface MapLabControls {
  flyToPreset: (id: FlyPresetId) => void
  setProjection: (mode: ProjectionMode) => Promise<void>
  setTerrainEnabled: (on: boolean) => Promise<void>
  setBuildingsEnabled: (on: boolean) => Promise<void>
  applyGeoJson: (text: string) => { ok: boolean; message: string }
  syncPins: (drafts: readonly LabPinDraft[]) => void
}

export function useImmersiveMapLab(
  containerRef: React.RefObject<HTMLDivElement | null>,
  enabled: boolean,
): {
  state: MapLabState
  controls: MapLabControls | null
} {
  const mapRef = useRef<ImmersiveMap | null>(null)
  const [mapReady, setMapReady] = useState(false)
  const [tilesReady, setTilesReady] = useState(false)
  const [viewReadout, setViewReadout] = useState('—')
  const [transition, setTransition] = useState(0)
  const [bootError, setBootError] = useState<string | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container || !enabled) return

    let disposed = false
    const zoneSourceName = 'lab-zone'

    void (async () => {
      try {
        const settings = buildMapSettings({
          terrainEnabled: true,
          buildingsEnabled: true,
          projection: 'globe',
        })
        const overview = getFlyPreset('overview')
        const map = await ImmersiveMap.create({
          container,
          settings,
          camera: overview.position,
        })
        if (disposed) {
          map.destroy()
          return
        }
        mapRef.current = map
        setMapReady(true)

        map.ready
          .then(() => {
            if (!disposed) setTilesReady(true)
          })
          .catch((err: unknown) => {
            const msg = err instanceof Error ? err.message : String(err)
            if (!disposed) setBootError(`Tiles failed to load: ${msg}`)
          })

        const updateView = (view: MapView, t: number) => {
          const [lon, lat] = view.center
          const bearingDeg = (view.bearing * 180) / Math.PI
          const pitchDeg = (view.pitch * 180) / Math.PI
          setViewReadout(
            `${lat.toFixed(4)}°, ${lon.toFixed(4)}° · z ${view.zoom.toFixed(2)} · bearing ${bearingDeg.toFixed(1)}° · pitch ${pitchDeg.toFixed(1)}° · morph ${(t * 100).toFixed(0)}%`,
          )
          setTransition(t)
        }

        map.onFrame((frame) => {
          updateView(map.view, frame.transition)
        })
        updateView(map.view, 0)

        map.layers.register(zoneSourceName, {
          geoJSON: DEFAULT_VALID_ZONE,
          identity: 'default-rome-zone',
        })
        map.layers.set([
          {
            source: zoneSourceName,
            polygonStyle: ImmersiveMapPolygonStyle.make({
              fillColor: [0.15, 0.55, 0.95, 0.28],
              strokeColor: [0.2, 0.7, 1, 0.95],
              strokeWidthPoints: 2.5,
            }),
          },
        ])
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        if (!disposed) setBootError(msg)
      }
    })()

    return () => {
      disposed = true
      mapRef.current?.destroy()
      mapRef.current = null
      setMapReady(false)
      setTilesReady(false)
    }
  }, [containerRef, enabled])

  const flyToPreset = useCallback((id: FlyPresetId) => {
    const map = mapRef.current
    if (!map) return
    const preset = getFlyPreset(id)
    map.camera.fly(preset.position, preset.flight)
  }, [])

  const setProjection = useCallback(async (mode: ProjectionMode) => {
    const map = mapRef.current
    if (!map) return
    const current = map.settings
    await map.setSettings(
      current.globe({ isEnabled: mode === 'globe' }),
    )
    if (mode === 'globe') {
      flyToPreset('overview')
    }
  }, [flyToPreset])

  const setTerrainEnabled = useCallback(async (on: boolean) => {
    const map = mapRef.current
    if (!map) return
    await map.setSettings((s) => s.groundRelief({ isEnabled: on }))
  }, [])

  const setBuildingsEnabled = useCallback(async (on: boolean) => {
    const map = mapRef.current
    if (!map) return
    await map.setSettings((s) =>
      s.buildingExtrusion({ buildingsMinimumZoom: on ? 14 : 30 }),
    )
  }, [])

  const applyGeoJson = useCallback((text: string) => {
    const map = mapRef.current
    const validation = validateGeoJsonText(text)
    if (!map) return validation
    if (!validation.ok) return validation
    const zoneSourceName = 'lab-zone'
    const identity = geoJsonSourceIdentity(text)
    map.layers.register(zoneSourceName, { geoJSON: text, identity })
    map.layers.set([
      ImmersiveMapLayer.make({
        source: zoneSourceName,
        polygonStyle: ImmersiveMapPolygonStyle.make({
          fillColor: [0.95, 0.35, 0.2, 0.32],
          strokeColor: [1, 0.55, 0.25, 0.95],
          strokeWidthPoints: 2.5,
        }),
      }),
    ])
    return validation
  }, [])

  const syncPins = useCallback((drafts: readonly LabPinDraft[]) => {
    const map = mapRef.current
    if (!map) return
    map.pins.set(visibleEnginePins(drafts))
  }, [])

  const controls: MapLabControls | null = mapReady
    ? {
        flyToPreset,
        setProjection,
        setTerrainEnabled,
        setBuildingsEnabled,
        applyGeoJson,
        syncPins,
      }
    : null

  return {
    state: {
      mapReady,
      tilesReady,
      engineVersion: immersiveMapVersion,
      viewReadout,
      transition,
      bootError,
    },
    controls,
  }
}

const DEFAULT_VALID_ZONE = `{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": { "name": "Lab zone" },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [12.48, 41.895],
            [12.505, 41.895],
            [12.505, 41.908],
            [12.48, 41.908],
            [12.48, 41.895]
          ]
        ]
      }
    }
  ]
}`