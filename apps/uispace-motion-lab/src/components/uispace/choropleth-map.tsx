// Generated from registry/choropleth-map/choropleth-map.spec.mjs: edit the spec, then run `pnpm generate`.
// Regions filled by value in stepped shades of one colour, with a legend of the steps: the region under the pointer shows its value, a click zooms in on it, and the arrows walk the map west to east.
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { createChoroplethMap, type MapValue, type GeoInput, type MapProjection } from '@uispace/maps/choropleth-map'

export interface ChoroplethMapProps {
  geo: GeoInput
  data?: MapValue[]
  object?: string
  projection?: MapProjection
  steps?: number
  label?: string
  format?: Intl.NumberFormatOptions
  tint?: string

  /** Added to the root element's classes. */
  className?: string
}

export function ChoroplethMap(props: ChoroplethMapProps) {
  const [controller] = useState(() => createChoroplethMap({ geo: props.geo, data: props.data, object: props.object, projection: props.projection, steps: props.steps, label: props.label, format: props.format, tint: props.tint }))
  const state = useSyncExternalStore(controller.subscribe, controller.getState, controller.getState)
  const root = useRef<HTMLElementTagNameMap['figure']>(null)

  useEffect(() => controller.setGeo(props.geo), [controller, props.geo])
  useEffect(() => controller.setData(props.data), [controller, props.data])
  useEffect(() => controller.setObject(props.object), [controller, props.object])
  useEffect(() => controller.setProjection(props.projection), [controller, props.projection])
  useEffect(() => controller.setSteps(props.steps), [controller, props.steps])
  useEffect(() => controller.setLabel(props.label), [controller, props.label])
  useEffect(() => controller.setFormat(props.format), [controller, props.format])
  useEffect(() => controller.setTint(props.tint), [controller, props.tint])
  useEffect(() => {
    Reflect.set(root.current!, Symbol.for('uispace'), { name: 'choropleth-map', controller: controller, agent: {'actions':{'zoom':'Zoom in on a region by its index; -1 zooms back out.','reset':'Zoom back out to the whole map.','highlight':'Show one region’s value by its index; -1 clears it.'}} })
    controller.mount(root.current!)
    return () => controller.destroy()
  }, [controller])

  return (
    <figure data-slot="choropleth-map" data-us="" ref={root} data-shown={state.shown ? '' : undefined} data-zoomed={state.zoomed ? '' : undefined} className={props.className}>
      <div data-slot="choropleth-map-plot" tabIndex={0} role="application" aria-roledescription="map" aria-label={state.summary} style={{ '--ratio': state.ratio } as CSSProperties}>
        <svg data-slot="choropleth-map-svg" aria-hidden="true" viewBox={state.box}>
          <g data-slot="choropleth-map-view" style={{ '--x': state.view.x, '--y': state.view.y, '--k': state.view.k } as CSSProperties}>
            {state.areas.map((a) => (
              <path key={a.id} data-slot="choropleth-map-area" d={a.d} data-index={a.index} data-active={a.active ? '' : undefined} data-dim={a.dim ? '' : undefined} data-empty={a.has ? undefined : ''} style={{ '--c': a.color } as CSSProperties}></path>
            ))}
          </g>
        </svg>
        {state.zoomed ? (
          <button type="button" data-slot="choropleth-map-reset" onClick={() => controller.reset()}>{'Zoom out'}</button>
        ) : null}
        {state.tip ? (
          <div data-slot="choropleth-map-tip" aria-hidden="true" data-below={state.tip?.below ? '' : undefined} style={{ '--x': state.tip?.x ?? '0%', '--y': state.tip?.y ?? '0%' } as CSSProperties}>
            <small>{state.tip?.label ?? ''}</small>
            <b>{state.tip?.value ?? ''}</b>
          </div>
        ) : null}
      </div>
      <figcaption data-slot="choropleth-map-legend">
        <span>{state.label}</span>
        <ol>
          {state.legend.map((l) => (
            <li key={l.id} style={{ '--c': l.color } as CSSProperties}><i aria-hidden="true"></i><small>{l.label}</small></li>
          ))}
        </ol>
      </figcaption>
    </figure>
  )
}
