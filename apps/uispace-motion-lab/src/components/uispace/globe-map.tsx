// Generated from registry/globe-map/globe-map.spec.mjs: edit the spec, then run `pnpm generate`.
// An orthographic Earth that turns slowly by itself: drag to spin it and fling to let it coast, places breathe on its face, arcs follow great circles with a light running along them, and choosing a place turns the globe to face it.
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { createGlobeMap, type MapPoint, type GlobeArc, type GeoInput } from '@uispace/maps/globe-map'

export interface GlobeMapProps {
  geo: GeoInput
  markers?: MapPoint[]
  arcs?: GlobeArc[]
  object?: string
  still?: boolean
  speed?: number
  format?: Intl.NumberFormatOptions
  selected?: string
  list?: boolean
  onSelect?: (event: { id: string }) => void

  /** Added to the root element's classes. */
  className?: string
}

export function GlobeMap(props: GlobeMapProps) {
  const [controller] = useState(() => createGlobeMap({ geo: props.geo, markers: props.markers, arcs: props.arcs, object: props.object, still: props.still, speed: props.speed, format: props.format, selected: props.selected, list: props.list }))
  const state = useSyncExternalStore(controller.subscribe, controller.getState, controller.getState)
  const root = useRef<HTMLElementTagNameMap['figure']>(null)

  // Latest handlers on every render, so callers can pass inline functions.
  useEffect(() => {
    controller.setOptions({ onSelect: props.onSelect })
  })
  useEffect(() => controller.setGeo(props.geo), [controller, props.geo])
  useEffect(() => controller.setMarkers(props.markers), [controller, props.markers])
  useEffect(() => controller.setArcs(props.arcs), [controller, props.arcs])
  useEffect(() => controller.setObject(props.object), [controller, props.object])
  useEffect(() => controller.setStill(props.still), [controller, props.still])
  useEffect(() => controller.setSpeed(props.speed), [controller, props.speed])
  useEffect(() => controller.setFormat(props.format), [controller, props.format])
  useEffect(() => controller.setSelected(props.selected), [controller, props.selected])
  useEffect(() => controller.setList(props.list), [controller, props.list])
  useEffect(() => {
    Reflect.set(root.current!, Symbol.for('uispace'), { name: 'globe-map', controller: controller, agent: {'actions':{'focus':'Turn the globe to face a place and select it: pass its id.'}} })
    controller.mount(root.current!)
    return () => controller.destroy()
  }, [controller])

  return (
    <figure data-slot="globe-map" data-us="" ref={root} data-dragging={state.dragging ? '' : undefined} className={props.className}>
      <div data-slot="globe-map-plot" tabIndex={0} role="application" aria-roledescription="map" aria-label={state.summary}>
        <canvas data-slot="globe-map-canvas" aria-hidden="true"></canvas>
        {state.tip ? (
          <div data-slot="globe-map-tip" aria-hidden="true" data-below={state.tip?.below ? '' : undefined} style={{ '--x': state.tip?.x ?? '0%', '--y': state.tip?.y ?? '0%' } as CSSProperties}>
            <small>{state.tip?.label ?? ''}</small>
            {state.tip?.value ? (
              <b>{state.tip?.value ?? ''}</b>
            ) : null}
          </div>
        ) : null}
      </div>
      {state.list ? (
        <ul data-slot="globe-map-places" aria-label="Places">
          {state.markers.map((m) => (
            <li key={m.id}>
              <button type="button" data-slot="globe-map-place" aria-pressed={m.selected ? 'true' : 'false'} data-active={m.active ? '' : undefined} onClick={() => controller.focus(m.id)}>
                <i aria-hidden="true"></i>
                <span>{m.label}</span>
                {m.value ? (
                  <b>{m.value}</b>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </figure>
  )
}
